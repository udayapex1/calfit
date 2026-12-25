import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
import type { TogetherJobsService } from '../src/together/together-jobs.service.js';
import type { ChallengesService } from '../src/together/challenges.service.js';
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
let jobs: TogetherJobsService;
let challenges: ChallengesService;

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
  jobs = app.get((await import('../src/together/together-jobs.service.js')).TogetherJobsService);
  challenges = app.get((await import('../src/together/challenges.service.js')).ChallengesService);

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

async function createGym(token: string, name = 'Together Gym'): Promise<Json> {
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

const del = (p: Person, path: string) => api('DELETE', path, { token: p.token });
const date = (n: number) => new Date(`${day(n)}T00:00:00.000Z`);
const present = (owner: Person, gym: Json, memberId: string) => post(owner, `/gyms/${gym.id}/members/${memberId}/check-ins`);
const buddies = async (p: Person) => (await get(p, '/users/me/buddies')).json;

describe('pausing a streak', () => {
  it('skips paused days, one pause at a time, and ends early', async () => {
    const a = await adult('pz');
    await prisma.streak.create({ data: { userId: a.id, currentStreak: 5, longestStreak: 5, totalCheckIns: 5, streakStartDate: date(-7), lastCheckInDate: date(-3) } });
    expect((await get(a, '/users/me/streak')).json.status).toBe('BROKEN'); // two days missed
    await prisma.streakPause.create({ data: { userId: a.id, startDate: date(-2), endDate: date(-1) } });
    expect((await get(a, '/users/me/streak')).json).toMatchObject({ status: 'ALIVE', currentStreak: 5, pause: null });
    await prisma.streakPause.deleteMany({ where: { userId: a.id } });
    await prisma.streak.update({ where: { userId: a.id }, data: { lastCheckInDate: date(-1) } });

    const paused = await post(a, '/users/me/streak/pause', { days: 3 });
    expect(paused.status).toBe(200);
    expect(paused.json.pause).toEqual({ startDate: today, endDate: day(2), active: true });
    const thisMonth = [0, 1, 2].filter((n) => day(n).slice(0, 7) === today.slice(0, 7)).length;
    expect(paused.json.pauseDaysLeft).toBe(7 - thisMonth);
    expect((await post(a, '/users/me/streak/pause', { days: 1 })).json.code).toBe('PAUSE_EXISTS');
    expect((await post(a, '/users/me/streak/pause', { days: 8 })).status).toBe(400);
    const ended = await del(a, '/users/me/streak/pause');
    expect(ended.json).toMatchObject({ status: 'ALIVE', pause: null });
    const fresh = await adult('pn');
    expect((await post(fresh, '/users/me/streak/pause', { days: 2 })).json.code).toBe('STREAK_NOT_ACTIVE');
  });
});

describe('streaks together', () => {
  it('pairs with a code, once, and not with your own', async () => {
    const [a, b] = [await withPhone('ca'), await adult('cb')];
    const code = await post(a, '/users/me/buddies/code');
    expect(code.status).toBe(201);
    expect(code.json.code).toMatch(/^\d{6}$/);
    expect((await buddies(a)).code.code).toBe(code.json.code);
    expect((await post(a, '/users/me/buddies/join', { code: code.json.code })).json.code).toBe('OWN_CODE');
    const joined = await post(b, '/users/me/buddies/join', { code: code.json.code });
    expect(joined.status).toBe(200);
    expect(joined.json).toMatchObject({ partner: { userId: a.id }, status: 'NONE', current: 0 });
    expect((await post(b, '/users/me/buddies/join', { code: code.json.code })).json.code).toBe('INVITE_NOT_FOUND');
    expect(await pushed(a)).toEqual(['User cb joined your streak together']);
    expect((await buddies(a)).code).toBeNull();
    expect((await post(b, '/users/me/buddies/join', { code: 'abc' })).status).toBe(400);
  });

  it('invites friends only, by notification and email, and grows when both check in', async () => {
    const [owner, a, b, c] = [await adult('io'), await withPhone('ia'), await withPhone('ib'), await adult('ic')];
    expect((await post(a, '/users/me/buddies/invites', { userId: b.id })).json.code).toBe('FRIENDS_ONLY');
    await makeFriends(a, b);
    pushes.length = 0;
    const sent = await post(a, '/users/me/buddies/invites', { userId: b.id });
    expect(sent.json).toMatchObject({ status: 'PENDING', buddy: null });
    expect((await post(a, '/users/me/buddies/invites', { userId: b.id })).json.inviteId).toBe(sent.json.inviteId); // once
    expect(await pushed(b)).toEqual(['User ia wants to keep a streak with you']);
    const [letter] = await mailed('ib');
    expect(letter).toMatchObject({ subject: 'User ia wants to keep a streak with you' });
    expect(letter!.html).toContain('email/friends.png');
    expect((await buddies(b)).incoming).toMatchObject([{ inviteId: sent.json.inviteId, person: { userId: a.id } }]);
    expect((await buddies(a)).outgoing).toMatchObject([{ person: { userId: b.id } }]);
    expect((await post(c, `/users/me/buddies/invites/${sent.json.inviteId}`, { accept: true })).json.code).toBe('INVITE_NOT_FOUND');
    const yes = await post(b, `/users/me/buddies/invites/${sent.json.inviteId}`, { accept: true });
    expect(yes.json).toMatchObject({ status: 'ACCEPTED', buddy: { partner: { userId: a.id } } });
    expect(await pushed(a)).toContain('User ib said yes to a streak together');
    expect((await post(a, '/users/me/buddies/invites', { userId: b.id })).json.code).toBe('ALREADY_TOGETHER');

    const gym = await createGym(owner.token);
    const [ma, mb] = [await activate(owner, gym, a), await activate(owner, gym, b)];
    await outbox.flush(); // the approval pushes go out before the list is cleared
    pushes.length = 0;
    await present(owner, gym, ma);
    expect(await pushed(b)).toEqual(['User checked in. Your turn!']);
    await present(owner, gym, mb);
    expect(await pushed(a)).toEqual(['1 day together with User']);
    expect((await buddies(a)).items).toMatchObject([{ status: 'DONE_TODAY', current: 1, meToday: true, partnerToday: true }]);
  });

  it('warns in the evening when it ends tonight, by email from 7 days', async () => {
    const [a, b] = [await withPhone('ea'), await withPhone('eb')];
    const pair = a.id < b.id ? { userAId: a.id, userBId: b.id } : { userAId: b.id, userBId: a.id };
    const row = await prisma.buddyStreak.create({ data: { ...pair, current: 8, longest: 8, startDate: date(-10), lastDate: date(-2) } });
    pushes.length = 0;
    expect(await jobs.remind(new Date())).toBeGreaterThanOrEqual(2);
    expect(await pushed(a)).toEqual(['Your 8-day streak with User ends tonight']);
    expect((await mailed('eb')).map((m) => m.subject)).toEqual(['Your 8-day streak with User ends tonight']);
    await jobs.remind(new Date());
    expect(await pushed(a)).toHaveLength(1); // once a day
    await prisma.buddyStreak.update({ where: { id: row.id }, data: { lastDate: date(-4) } });
    expect((await buddies(a)).items).toMatchObject([{ status: 'BROKEN', current: 0 }]);
    expect((await del(a, `/users/me/buddies/${row.id}`)).status).toBe(204);
    expect((await buddies(a)).items).toEqual([]);
  });
});

describe('challenges', () => {
  it('between friends: invite, accept, score and result; a block ends it all', async () => {
    const [owner, a, b, c] = [await adult('ho'), await withPhone('ha'), await withPhone('hb'), await adult('hc')];
    const body = { userId: b.id, kind: 'CHECK_INS', days: 7 };
    expect((await post(a, '/users/me/challenges', body)).json.code).toBe('FRIENDS_ONLY');
    await makeFriends(a, b);
    expect((await post(a, '/users/me/challenges', { ...body, kind: 'LIFT' })).status).toBe(400); // no exercise
    expect((await post(a, '/users/me/challenges', { ...body, days: 5 })).status).toBe(400);
    pushes.length = 0;
    const made = await post(a, '/users/me/challenges', body);
    expect(made.json).toMatchObject({ status: 'PENDING', title: 'Most check-ins', mine: true, opponent: { userId: b.id }, me: null });
    expect((await post(a, '/users/me/challenges', body)).json.code).toBe('CHALLENGE_EXISTS');
    expect(await pushed(b)).toEqual(['User ha challenged you']);
    expect((await mailed('hb')).map((m) => m.subject)).toEqual(['User ha challenged you']);
    expect((await post(c, `/users/me/challenges/${made.json.challengeId}`, { accept: true })).json.code).toBe('CHALLENGE_NOT_FOUND');
    const yes = await post(b, `/users/me/challenges/${made.json.challengeId}`, { accept: true });
    expect(yes.json).toMatchObject({ status: 'ACTIVE', startDate: today, endDate: day(6), daysLeft: 7, mine: false });
    expect(await pushed(a)).toEqual(['User hb accepted your challenge']);

    const gym = await createGym(owner.token);
    await present(owner, gym, await activate(owner, gym, a));
    const [running] = (await get(a, '/users/me/challenges')).json.items;
    expect(running).toMatchObject({ me: { value: 1, text: '1 check-in' }, them: { value: 0 } });

    await prisma.challenge.update({ where: { id: made.json.challengeId }, data: { startDate: date(-7), endDate: date(-1) } });
    await prisma.checkIn.updateMany({ where: { userId: a.id }, data: { checkInDate: date(-1) } });
    expect(await challenges.finishDue()).toBeGreaterThanOrEqual(1);
    expect(await pushed(a)).toContain('You won your challenge against User!');
    expect(await pushed(b)).toContain('User won your challenge');
    expect((await get(b, '/users/me/challenges')).json.items[0]).toMatchObject({ status: 'DONE', result: 'LOST' });

    const lift = await post(a, '/users/me/challenges', { userId: b.id, kind: 'LIFT', exercise: 'SQUAT', days: 3 });
    expect(lift.json.title).toBe('Best squat');
    await put(b, `/people/${a.id}/block`);
    expect((await prisma.challenge.findUniqueOrThrow({ where: { id: lift.json.challengeId } })).status).toBe('CANCELLED');
  });
});

describe('test notification', () => {
  it('says what happened', async () => {
    const [a, b] = [await withPhone('ta'), await adult('tb')];
    expect((await post(a, '/users/me/notification-settings/test')).json).toEqual({ result: 'SENT', devices: 1, error: null });
    expect(await pushed(a)).toContain('Test notification');
    expect((await post(b, '/users/me/notification-settings/test')).json).toEqual({ result: 'NO_DEVICE', devices: 0, error: null });
  });
});
