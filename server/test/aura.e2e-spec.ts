import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dots } from '../src/aura/aura.js';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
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

// Stand-ins for Expo and Resend. Everything else, such as the calls to the app under test, goes through.
const pushes: Json[] = [];
const emails: Json[] = [];
const realFetch = globalThis.fetch;
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  const to = String(url);
  if (to.includes('getReceipts')) {
    const { ids } = JSON.parse(String(init.body)) as { ids: string[] };
    return Response.json({ data: Object.fromEntries(ids.map((id) => [id, { status: 'ok' }])) });
  }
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

  // The badges come from the migrations. The scratch database uses the default rest-day rule.
  const rule = { windowDays: 7, allowed: 1 };
  await prisma.appConfig.upsert({ where: { key: 'streak.rest_day' }, create: { key: 'streak.rest_day', value: rule }, update: { value: rule } });

  outbox = app.get((await import('../src/notifications/notifications.service.js')).NotificationsService);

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
      await prisma.chat.deleteMany({ where: { OR: [{ ownerId: { in: ids } }, { userAId: { in: ids } }, { userBId: { in: ids } }] } });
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
const follow = (p: Person, who: Person) => put(p, `/people/${who.id}/follow`);
const makeFriends = async (a: Person, b: Person) => { await follow(a, b); await follow(b, a); };

const tokenOf = (p: Person) => `ExponentPushToken[${p.id}]`;
async function withPhone(label: string): Promise<Person> {
  const p = await adult(label);
  await prisma.user.update({ where: { id: p.id }, data: { email: `${uname(label)}@example.com` } });
  expect((await post(p, '/users/me/device-tokens', { token: tokenOf(p), platform: 'android', channels: true })).status).toBe(201);
  return p;
}
const pushed = async (p: Person) => { await outbox.flush(); return pushes.filter((m) => m.to === tokenOf(p)).map((m) => m.title as string); };

// ---------------------------------------------------------------- data, written straight to the database

async function streak(p: Person, current: number, last: string, longest = current) {
  await prisma.streak.upsert({
    where: { userId: p.id },
    create: { userId: p.id, currentStreak: current, longestStreak: longest, lastCheckInDate: new Date(`${last}T00:00:00Z`), streakStartDate: new Date(`${addDays(last, 1 - current)}T00:00:00Z`), totalCheckIns: longest },
    update: { currentStreak: current, longestStreak: longest, lastCheckInDate: new Date(`${last}T00:00:00Z`) },
  });
}
const checkIn = (p: Person, gymId: string, on: string) => prisma.checkIn.create({ data: { userId: p.id, gymId, checkInDate: new Date(`${on}T00:00:00Z`), source: 'MANUAL' } });
async function workout(p: Person, on: string, volumeKg: number, lift?: { exercise: string; kg: number; verified?: boolean }) {
  const w = await prisma.workoutLog.create({ data: { userId: p.id, loggedOn: new Date(`${on}T00:00:00Z`), totalVolumeKg: volumeKg } });
  if (lift) await prisma.lift.create({ data: { userId: p.id, workoutId: w.id, exercise: lift.exercise, weightKg: lift.kg, reps: 1, performedOn: new Date(`${on}T00:00:00Z`), status: lift.verified === false ? 'SELF_REPORTED' : 'VERIFIED' } });
}
const board = async (p: Person, gymId: string, q: Record<string, string> = {}) => {
  const res = await get(p, `/users/me/aura?${new URLSearchParams({ gymId, ...q })}`);
  expect(res.status).toBe(200);
  return res.json;
};
// Only this run's people: the scratch database may hold others in the same city.
const ours = (b: Json) => (b.items as Json[]).filter((i) => i.isMe || String(i.person.username).startsWith(`e2e${tag}`));
const rows = (b: Json) => ours(b).map((i) => [i.isMe ? 'me' : i.person.username.replace(`e2e${tag}`, ''), i.score, i.rank]);

describe('aura boards', () => {
  it('ranks streak, consistency, volume and strength at the gym, in the city and among friends', async () => {
    const owner = await adult('own');
    const [a, b, c] = [await adult('a'), await adult('b'), await adult('c')];
    const gym = await createGym(owner.token, 'Aura Gym');
    for (const p of [a, b, c]) await activate(owner, gym, p);
    const owner2 = await adult('own2');
    const d = await adult('d');
    const gym2 = await createGym(owner2.token, 'Other Gym');
    await activate(owner2, gym2, d);
    const outsider = await adult('out');

    // Streak: a stored streak whose last check-in is long gone counts as 0 now. Equal scores share a rank.
    await streak(a, 5, today);
    await streak(b, 3, today);
    await streak(c, 8, day(-10));
    expect(rows(await board(a, gym.id))).toEqual([['me', 5, 1], ['b', 3, 2]]);
    expect(rows(await board(a, gym.id, { longest: 'true' }))).toEqual([['c', 8, 1], ['me', 5, 2], ['b', 3, 3]]);
    await streak(b, 5, today);
    expect(rows(await board(b, gym.id)).map((r) => r[2])).toEqual([1, 1]);

    // Consistency: days with a check-in.
    await checkIn(a, gym.id, today);
    await checkIn(a, gym.id, day(-1));
    await checkIn(b, gym.id, today);
    expect(rows(await board(a, gym.id, { board: 'CONSISTENCY', period: 'ALL' }))).toEqual([['me', 2, 1], ['b', 1, 2]]);

    // Volume: opt-in only, and only on days with a check-in.
    await workout(a, today, 2400);
    await workout(b, day(-3), 9000);
    let v = await board(a, gym.id, { board: 'VOLUME', period: 'ALL' });
    expect(v.items).toEqual([]);
    expect(v.joined.volume).toBe(false);
    expect((await api('PATCH', '/users/me/aura-settings', { token: a.token, body: { volumeBoard: true } })).json.volumeBoard).toBe(true);
    expect((await api('PATCH', '/users/me/aura-settings', { token: b.token, body: { volumeBoard: true } })).status).toBe(200);
    v = await board(a, gym.id, { board: 'VOLUME', period: 'ALL' });
    expect(rows(v)).toEqual([['me', 2.4, 1]]);
    expect(v.me.text).toBe('2.4 t');

    // Strength: DOTS of the heaviest verified set; needs a body weight and formula.
    expect((await board(a, gym.id, { board: 'STRENGTH' })).needsBodyWeight).toBe(true);
    const set = await api('PATCH', '/users/me/aura-settings', { token: a.token, body: { strengthBoard: true, bodyWeightKg: 80, strengthFormula: 'MEN' } });
    expect(set.json).toMatchObject({ strengthBoard: true, bodyWeightKg: 80, strengthFormula: 'MEN', weightClass: 'Up to 83 kg' });
    await api('PATCH', '/users/me/aura-settings', { token: b.token, body: { strengthBoard: true, bodyWeightKg: 60, strengthFormula: 'MEN' } });
    await workout(a, day(-2), 0, { exercise: 'SQUAT', kg: 150 });
    await workout(a, day(-1), 0, { exercise: 'SQUAT', kg: 200, verified: false }); // not verified: does not count
    await workout(b, day(-2), 0, { exercise: 'SQUAT', kg: 130 });
    const s = await board(a, gym.id, { board: 'STRENGTH', exercise: 'SQUAT' });
    expect(s.needsBodyWeight).toBe(false);
    expect(rows(s).map((r) => r[0])).toEqual(['b', 'me']); // 130 kg at 60 kg beats 150 kg at 80 kg
    expect(s.items[1].score).toBe(dots(150, 80, 'MEN'));
    expect(JSON.stringify(s)).not.toContain('bodyWeight');
    const cls = await board(a, gym.id, { board: 'STRENGTH', exercise: 'SQUAT', weightClass: 'true' });
    expect(rows(cls).map((r) => r[0])).toEqual(['me']);
    expect(cls.myClass).toBe('Up to 83 kg');

    // City: only people who joined, from every gym in the city, with their gym's name.
    await streak(d, 9, today);
    let city = await board(a, gym.id, { scope: 'CITY' });
    expect(rows(city)).toEqual([]);
    await api('PATCH', '/users/me/aura-settings', { token: d.token, body: { cityBoard: true } });
    city = await board(a, gym.id, { scope: 'CITY' });
    expect(rows(city).map((r) => r[0])).toEqual(['d']);
    expect(city.me).toBeNull();
    await api('PATCH', '/users/me/aura-settings', { token: a.token, body: { cityBoard: true } });
    city = await board(a, gym.id, { scope: 'CITY' });
    expect(rows(city).map((r) => r[0])).toEqual(['d', 'me']);
    expect(ours(city)[0]!.gymName).toBe(`Other Gym ${tag}`);
    expect(city.city).toBe('Jabalpur');

    // Friends: people I follow. A private profile at my gym shows only to people it accepted.
    await follow(a, d);
    expect(rows(await board(a, gym.id, { scope: 'FRIENDS' }))).toEqual([['d', 9, 1], ['me', 5, 2]]);
    await prisma.user.update({ where: { id: b.id }, data: { privacy: 'PRIVATE' } });
    expect(rows(await board(a, gym.id)).map((r) => r[0])).toEqual(['me']);
    await prisma.user.update({ where: { id: b.id }, data: { privacy: 'PUBLIC' } });

    // A block hides both ways; a gym I am not in is not found.
    expect((await put(b, `/people/${a.id}/block`)).status).toBeLessThan(300);
    expect(rows(await board(a, gym.id)).map((r) => r[0])).toEqual(['me']);
    expect((await get(outsider, `/users/me/aura?gymId=${gym.id}`)).status).toBe(404);
    expect((await get(a, `/users/me/aura?gymId=${gym.id}&board=NOPE`)).status).toBe(400);
  });
});

describe('who may notify me', () => {
  it('pushes only from the people and gyms chosen, and quiet hours can be turned off', async () => {
    const owner = await adult('aown');
    const me = await withPhone('me');
    const [b, c] = [await adult('ab'), await adult('ac')];
    const gym = await createGym(owner.token, 'Alert Gym');
    await activate(owner, gym, me);
    await makeFriends(me, b);
    await makeFriends(me, c);

    expect((await get(me, '/users/me/alerts')).json).toEqual({ people: { mode: 'EVERYONE', chosen: [] }, communities: { mode: 'EVERYONE', chosen: [] } });
    const set = await put(me, '/users/me/alerts', { people: { mode: 'CHOSEN', chosen: [b.id, b.id] } });
    expect(set.json.people).toEqual({ mode: 'CHOSEN', chosen: [b.id] });
    expect(set.json.communities.mode).toBe('EVERYONE');
    expect((await put(me, '/users/me/alerts', {})).status).toBe(400);
    expect((await put(me, '/users/me/alerts', { people: { mode: 'SOME', chosen: [] } })).status).toBe(400);

    expect((await post(b, `/people/${me.id}/cheer`, { kind: 'STRONG' })).status).toBe(200);
    expect((await post(c, `/people/${me.id}/cheer`, { kind: 'FIRE' })).status).toBe(200);
    const titles = await pushed(me);
    expect(titles).toContain('User ab cheers you on');
    expect(titles).not.toContain('User ac cheers you on');
    // Muted ones still appear in the app.
    expect(await prisma.notification.count({ where: { userId: me.id, type: 'CHEER' } })).toBe(2);

    await put(me, '/users/me/alerts', { communities: { mode: 'NONE', chosen: [] } });
    expect((await post(owner, `/gyms/${gym.id}/broadcasts`, { title: 'Closed early', body: 'We close at 6.' })).status).toBe(201);
    expect(await pushed(me)).not.toContain('Closed early');
    expect(await prisma.notification.count({ where: { userId: me.id, type: 'BROADCAST' } })).toBe(1);
    await put(me, '/users/me/alerts', { communities: { mode: 'CHOSEN', chosen: [gym.id] } });
    await post(owner, `/gyms/${gym.id}/broadcasts`, { title: 'Open late', body: 'Open till 11.' });
    expect(await pushed(me)).toContain('Open late');

    // Quiet hours: on by default, and a switch like the others.
    expect((await get(me, '/users/me/notification-settings')).json.quietHours).toBe(true);
    expect((await api('PATCH', '/users/me/notification-settings', { token: me.token, body: { quietHours: false } })).json.quietHours).toBe(false);
  });
});
