import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
import type { FollowerDigestService } from '../src/email/follower-digest.service.js';
import type { NotificationsService } from '../src/notifications/notifications.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { ALLOWED_TEST_DATABASES, E2E_ADMIN_API_KEY } from './support/e2e-env.js';

// The database guard already ran (see test/support/e2e-setup.ts) before this file was loaded.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let app: INestApplication;
let prisma: PrismaService;
let baseUrl = '';
let outbox: NotificationsService;
let digest: FollowerDigestService;

// Stand-ins for Expo and Resend. Everything else, such as the calls to the app under test, goes through.
const pushes: Json[] = [];
const emails: Json[] = [];
const realFetch = globalThis.fetch;
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  const to = String(url);
  if (to.startsWith('https://exp.host/')) {
    const batch = JSON.parse(String(init.body)) as Json[];
    pushes.push(...batch);
    return Response.json({ data: batch.map(() => ({ status: 'ok' })) });
  }
  if (to.startsWith('https://api.resend.com/')) {
    emails.push(...(JSON.parse(String(init.body)) as Json[]));
    return Response.json({ data: [] });
  }
  return realFetch(url, init);
});
Object.assign(process.env, { EXPO_ACCESS_TOKEN: 'e2e-expo', RESEND_API_KEY: 'e2e-resend', EMAIL_FROM: 'CALFIT <e2e@example.com>', PUBLIC_URL: 'https://api.example.com' });

const tag = randomBytes(3).toString('hex');
const phones: string[] = [];
const people: string[] = []; // a deleted account has no phone left to find it by
const uname = (label: string) => `e2e${tag}${label}`;
const today = istDateString();
const day = (n: number) => addDays(today, n);
const HERE = { latitude: 23.1815, longitude: 79.9864 };
const BADGE_DAYS = [7, 14, 30, 60, 100, 200, 365];

beforeAll(async () => {
  const { AppModule } = await import('../src/app.module.js');
  const { PrismaService: PrismaServiceClass } = await import('../src/prisma/prisma.service.js');
  const { createRequestLogger } = await import('../src/common/logging/request-logger.js');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  app.use(createRequestLogger({ log: () => undefined, warn: () => undefined, error: () => undefined }));
  await app.init();
  prisma = app.get(PrismaServiceClass);

  const rows = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() AS db`;
  const connected = rows[0]?.db ?? '(unknown)';
  if (!ALLOWED_TEST_DATABASES.includes(connected)) {
    await app.close();
    throw new Error(`Refusing to run: connected to "${connected}", which is not a test database.`);
  }

  // Reference data, as prisma/seed.ts creates it. The scratch database uses the default rest-day rule.
  for (const days of BADGE_DAYS) {
    const data = { name: `${days} Day Streak`, description: `Checked in ${days} days in a row`, streakThreshold: days };
    await prisma.badge.upsert({ where: { code: `STREAK_${days}` }, create: { code: `STREAK_${days}`, ...data }, update: data });
  }
  const rule = { windowDays: 7, allowed: 1 };
  await prisma.appConfig.upsert({ where: { key: 'streak.rest_day' }, create: { key: 'streak.rest_day', value: rule }, update: { value: rule } });

  outbox = app.get((await import('../src/notifications/notifications.service.js')).NotificationsService);
  digest = app.get((await import('../src/email/follower-digest.service.js')).FollowerDigestService);

  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
}, 60_000);

afterAll(async () => {
  try {
    if (prisma) {
      const ids = people;
      const gyms = await prisma.gym.findMany({ where: { createdById: { in: ids } }, select: { id: true } });
      // check_ins restrict deletion of their gym and user, so they go first.
      await prisma.checkIn.deleteMany({ where: { OR: [{ userId: { in: ids } }, { gymId: { in: gyms.map((g) => g.id) } }] } });
      await prisma.gym.deleteMany({ where: { createdById: { in: ids } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.otpRequest.deleteMany({ where: { phone: { in: phones } } });
      await prisma.dataDeletionRequest.deleteMany({ where: { userId: { in: ids } } });
      await prisma.report.deleteMany({ where: { reporterId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } }); // streaks, events and badges cascade
    }
  } finally {
    await app?.close();
  }
});

// ---------------------------------------------------------------- helpers

function newPhone(): string {
  const phone = `+919${String(randomInt(0, 1_000_000_000)).padStart(9, '0')}`;
  phones.push(phone);
  return phone;
}

async function api(method: string, path: string, opts: { body?: unknown; token?: string; admin?: boolean } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.admin) headers['x-admin-api-key'] = E2E_ADMIN_API_KEY;
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  let json: Json = {};
  try {
    json = text ? (JSON.parse(text) as Json) : {};
  } catch {
    /* not JSON */
  }
  return { status: res.status, json, text, headers: res.headers };
}

async function signIn(phone = newPhone()): Promise<{ phone: string; token: string }> {
  // Google is the only way in; the fake verifier (test env) maps this token to one stable account per phone.
  const res = await api('POST', '/auth/google', { body: { idToken: `fake-google:${phone.slice(1)}`, acceptedTerms: true } });
  expect(res.status).toBe(200);
  if (res.json.user?.phoneVerified !== true) {
    const token = res.json.accessToken as string;
    expect((await api('POST', '/auth/phone/otp/request', { token, body: { phone } })).status).toBe(200);
    expect((await api('POST', '/auth/phone/verify', { token, body: { phone, code: '123456' } })).status).toBe(200);
  }
  return { phone, token: res.json.accessToken as string };
}

function dobFor(ageYears: number): string {
  const d = new Date(`${today}T00:00:00.000Z`);
  d.setUTCFullYear(d.getUTCFullYear() - ageYears);
  d.setUTCDate(d.getUTCDate() - 30);
  return d.toISOString().slice(0, 10);
}

interface Person {
  phone: string;
  token: string;
  id: string;
}

async function adult(label: string): Promise<Person> {
  const session = await signIn();
  const res = await api('PUT', '/users/me/profile', {
    token: session.token,
    body: { name: `User ${label}`, username: uname(label), dateOfBirth: dobFor(30) },
  });
  expect(res.status).toBe(200);
  const id = (await prisma.user.findUniqueOrThrow({ where: { phone: session.phone } })).id;
  people.push(id);
  return { ...session, id };
}

async function createGym(token: string, name = 'Feed Gym'): Promise<Json> {
  const res = await api('POST', '/gyms', { token, body: { name: `${name} ${tag}`, city: 'Jabalpur', ...HERE } });
  expect(res.status).toBe(201);
  return res.json;
}

// Joins with the gym code and is approved: an ACTIVE MEMBER. joinedAt is moved back so past holidays can count.
async function activate(owner: Person, gym: Json, person: Person): Promise<string> {
  const joined = await api('POST', '/gyms/join', { token: person.token, body: { code: gym.code, whatsappConsent: false } });
  expect(joined.status).toBe(200);
  const row = await prisma.gymMember.findFirstOrThrow({ where: { gymId: gym.id, userId: person.id, role: 'MEMBER' } });
  if (row.status !== 'ACTIVE') {
    expect((await api('POST', `/gyms/${gym.id}/join-requests/${row.id}/approve`, { token: owner.token })).status).toBe(200);
  }
  await prisma.gymMember.update({ where: { id: row.id }, data: { joinedAt: new Date(`${day(-60)}T00:00:00.000Z`) } });
  return row.id;
}

const get = (p: Person, path: string) => api('GET', path, { token: p.token });
const put = (p: Person, path: string, body?: unknown) => api('PUT', path, { token: p.token, ...(body === undefined ? {} : { body }) });
const post = (p: Person, path: string, body?: unknown) => api('POST', path, { token: p.token, ...(body === undefined ? {} : { body }) });
const patch = (p: Person, path: string, body: unknown) => api('PATCH', path, { token: p.token, body });
const follow = (p: Person, who: Person) => put(p, `/people/${who.id}/follow`);
const bench = (p: Person, weightKg: number, extra: Json = {}) =>
  post(p, '/users/me/workouts', { exercises: [{ exercise: 'BENCH_PRESS', sets: [{ reps: 1, weightKg }] }], ...extra });
const feed = async (p: Person, query = '') => (await get(p, `/users/me/feed${query}`)).json.items as Json[];
const notices = (p: Person, type: string) => prisma.notification.count({ where: { userId: p.id, type: type as never } });
const makeFriends = async (a: Person, b: Person) => { await follow(a, b); await follow(b, a); };

const tokenOf = (p: Person) => `ExponentPushToken[${p.id}]`;
async function withPhone(label: string): Promise<Person> {
  const p = await adult(label);
  await prisma.user.update({ where: { id: p.id }, data: { email: `${uname(label)}@example.com` } });
  expect((await post(p, '/users/me/device-tokens', { token: tokenOf(p), platform: 'android', channels: true })).status).toBe(201);
  return p;
}
const pushed = async (p: Person) => { await outbox.flush(); return pushes.filter((m) => m.to === tokenOf(p)).map((m) => m.title as string); };
const mailed = async (label: string) => { await outbox.flush(); return emails.filter((m) => m.to[0] === `${uname(label)}@example.com`); };

describe('what reaches a phone', () => {
  it('followers, and the records of friends once a day', async () => {
    const [a, b, c] = [await withPhone('pa'), await withPhone('pb'), await withPhone('pc')];
    await makeFriends(a, b);
    await follow(c, a); // not a friend
    expect(await pushed(a)).toEqual(['New follower', 'New follower']);
    await bench(a, 80);
    await bench(a, 90);
    expect(await pushed(b)).toEqual(['New follower', 'User pa set a new record']);
    expect(await pushed(c)).toEqual([]);
    const record = pushes.find((m) => m.to === tokenOf(b) && m.data.type === 'FRIEND_POST')!;
    expect(record.body).toBe('Bench press 80 kg x 1');
    expect((await get(b, `/posts/${record.data.postId}`)).status).toBe(200);
  });

  it('gathers likes in one line and buzzes once in a while', async () => {
    const [a, b, c, d] = [await withPhone('ka'), await adult('kb'), await adult('kc'), await adult('kd')];
    await bench(a, 70);
    const id = (await feed(a))[0]!.postId as string;
    const line = async () => (await prisma.notification.findMany({ where: { userId: a.id, type: 'LIKE' }, orderBy: { createdAt: 'asc' } })).map((n) => n.title);
    await put(b, `/posts/${id}/like`);
    await put(c, `/posts/${id}/like`);
    expect(await line()).toEqual(['User kc and 1 other like your post']);
    expect(await pushed(a)).toEqual(['User kb likes your post']);
    await prisma.notification.updateMany({ where: { userId: a.id }, data: { readAt: new Date() } });
    await put(d, `/posts/${id}/like`);
    expect(await line()).toEqual(['User kc and 1 other like your post', 'User kd and 2 others like your post']);
    expect(await pushed(a)).toHaveLength(1);
  });

  it('what the gym does, with an email for what matters', async () => {
    const [owner, m] = [await withPhone('go'), await withPhone('gm')];
    const gym = await createGym(owner.token);
    const memberId = await activate(owner, gym, m);
    expect(await pushed(owner)).toEqual(['New join request']);
    expect(await pushed(m)).toEqual(['Gym membership approved']);

    const plan = await post(owner, `/gyms/${gym.id}/plans`, { name: 'Monthly', durationDays: 30, price: 1500 });
    const fee = await post(owner, `/gyms/${gym.id}/members/${memberId}/fees`, { planId: plan.json.planId, startDate: today });
    expect(fee.status).toBe(201);
    expect((await post(owner, `/gyms/${gym.id}/fees/${fee.json.feeId}/payments`, { amount: 1000, method: 'CASH' })).status).toBe(201);
    await post(owner, `/gyms/${gym.id}/broadcasts`, { title: 'Closed early', body: 'We close at 6.', pin: true });
    await post(owner, `/gyms/${gym.id}/broadcasts`, { title: 'New towels', body: 'Blue ones.', pin: false });
    expect((await pushed(m)).slice(1)).toEqual([`${gym.name} received your payment`, 'Closed early', 'New towels']);
    expect(JSON.stringify(pushes.filter((x) => x.to === tokenOf(m)))).not.toMatch(/1,?000/); // a locked screen
    const letters = await mailed('gm');
    expect(letters.map((l) => l.subject)).toEqual(['Gym membership approved', `${gym.name} received your payment`, 'Closed early']);
    expect(letters[1]!.text).toMatch(/received\n.*1,?000[\s\S]*Receipt: R-/);
    expect(letters.map((l) => /email\/(?!logo)(\w+)\.png/.exec(l.html)?.[1])).toEqual(['welcome', 'paid', 'notice']);
    expect(letters[2]!.html).toContain(`Notice from ${gym.name}`);
  });

  it('only what a person left on, also through the link in an email', async () => {
    const [a, b] = [await withPhone('sa'), await adult('sb')];
    const all = { pushFriends: true, pushGym: true, pushFees: true, pushReminders: true, emailFees: true, emailGym: true, emailFriends: true, emailStreaks: true, quietHours: true };
    expect((await get(a, '/users/me/notification-settings')).json).toEqual(all);
    expect((await patch(a, '/users/me/notification-settings', {})).status).toBe(400);
    expect((await patch(a, '/users/me/notification-settings', { pushFriends: false })).json).toEqual({ ...all, pushFriends: false });
    await follow(b, a);
    expect(await pushed(a)).toEqual([]);
    expect(await notices(a, 'FOLLOW')).toBe(1); // still in the app

    expect(await digest.run(new Date())).toBeGreaterThan(0);
    expect(await digest.run(new Date())).toBe(0); // once a day
    const [letter, ...more] = await mailed('sa');
    expect(more).toEqual([]);
    expect(letter!.subject).toBe('User sb follows you now.');
    expect(letter!.text).toContain('You have a new follower\n\nUser sb follows you now');
    const path = String(letter!.headers['List-Unsubscribe']).slice(1, -1).replace('https://api.example.com/api/v1', '');
    expect((await api('GET', path)).text).toContain('<button');
    expect((await get(a, '/users/me/notification-settings')).json.emailFriends).toBe(true); // opening it changes nothing
    expect((await api('POST', path)).text).toContain('Done');
    expect((await get(a, '/users/me/notification-settings')).json).toEqual({ ...all, pushFriends: false, emailFriends: false });
    expect((await api('POST', `${path}x`)).text).toContain('does not work');
    expect((await api('DELETE', '/users/me', { token: a.token, body: { confirm: 'DELETE' } })).status).toBe(204);
    expect(await prisma.notificationSettings.count({ where: { userId: a.id } })).toBe(0);
  });

  it('leaves out followers already seen in the app', async () => {
    const [a, b] = [await withPhone('ra'), await adult('rb')];
    await follow(b, a);
    await prisma.notification.updateMany({ where: { userId: a.id }, data: { readAt: new Date() } });
    await digest.run(new Date());
    expect(await mailed('ra')).toEqual([]);
  });
});
