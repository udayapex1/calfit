import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

async function createGym(token: string, name = 'Circle Gym'): Promise<Json> {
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
const circle = async (p: Person) => (await get(p, '/users/me/circle')).json;
const homie = (owner: Person, n: number, last: number | null, hold: number | null = null) =>
  prisma.homieStreak.upsert({
    where: { ownerId: owner.id },
    create: { ownerId: owner.id, current: n, longest: n, lastDate: last === null ? null : date(last), holdDate: hold === null ? null : date(hold) },
    update: { current: n, longest: n, lastDate: last === null ? null : date(last), holdDate: hold === null ? null : date(hold) },
  });
async function homies(owner: Person, ...people: Person[]) {
  for (const p of people) {
    const sent = await post(owner, '/users/me/circle/invites', { userId: p.id });
    expect(sent.status).toBe(201);
    expect((await post(p, `/users/me/circle/invites/${sent.json.inviteId}`, { accept: true })).status).toBe(200);
  }
}

describe('homie circles', () => {
  it('invites by notification, and the homie must say yes', async () => {
    const [a, b, c] = [await withPhone('ha'), await withPhone('hb'), await adult('hc')];
    await outbox.flush();
    pushes.length = 0;
    const sent = await post(a, '/users/me/circle/invites', { userId: b.id });
    expect(sent.json).toMatchObject({ status: 'PENDING' });
    expect((await post(a, '/users/me/circle/invites', { userId: b.id })).json.inviteId).toBe(sent.json.inviteId); // once
    expect((await post(a, '/users/me/circle/invites', { userId: a.id })).status).toBe(404);
    expect(await pushed(b)).toEqual(['User ha wants you in their circle']);
    expect((await mailed('hb')).map((m) => m.subject)).toEqual(['User ha wants you in their circle']);
    expect((await circle(a)).circle.total).toBe(1); // not before they say yes
    expect((await circle(a)).invited.map((i: Json) => i.person.userId)).toEqual([b.id]);
    expect((await circle(b)).incoming.map((i: Json) => i.person.userId)).toEqual([a.id]);

    const yes = await post(b, `/users/me/circle/invites/${sent.json.inviteId}`, { accept: true });
    expect(yes.json).toMatchObject({ status: 'ACCEPTED', circle: { total: 2, owner: { userId: a.id } } });
    expect(await pushed(a)).toEqual(['User hb joined your circle']);
    expect((await circle(b)).memberOf.map((x: Json) => x.owner.userId)).toEqual([a.id]);
    expect((await circle(b)).circle.total).toBe(1); // directional: b's own circle is still empty
    expect((await post(a, '/users/me/circle/invites', { userId: b.id })).json.code).toBe('ALREADY_IN_CIRCLE');

    const no = await post(a, '/users/me/circle/invites', { userId: c.id });
    expect((await post(c, `/users/me/circle/invites/${no.json.inviteId}`, { accept: false })).json.status).toBe('DECLINED');
    expect((await circle(a)).invited).toEqual([]);

    expect((await del(b, `/users/me/circle/memberships/${a.id}`)).status).toBe(204);
    expect((await circle(a)).circle.total).toBe(1);
    expect((await del(b, `/users/me/circle/memberships/${a.id}`)).json.code).toBe('NOT_IN_CIRCLE');
  });

  it('grows when everyone checks in, keeps over a closed gym, and resets after a miss', async () => {
    const owner = await adult('go');
    const gym = await createGym(owner.token);
    const [a, b, c, d] = [await withPhone('ga'), await withPhone('gb'), await adult('gc'), await adult('gd')];
    const ids = new Map<Person, string>();
    for (const p of [a, b, c, d]) ids.set(p, await activate(owner, gym, p));
    await homies(a, b);
    await homies(c, d);

    // a and b: last complete two days ago, and the gym was closed yesterday.
    await homie(a, 4, -2);
    await prisma.gymHoliday.create({ data: { gymId: gym.id, date: date(-1) } });
    expect((await circle(a)).circle.streak).toMatchObject({ status: 'ALIVE', current: 4 });
    // c and d: last complete three days ago. Two days ago was a miss, so it starts again.
    await homie(c, 9, -3);
    expect((await circle(c)).circle.streak).toMatchObject({ status: 'BROKEN', current: 0 });

    await outbox.flush();
    pushes.length = 0;
    expect((await present(owner, gym, ids.get(a)!)).status).toBe(201);
    const half = (await circle(a)).circle;
    expect(half).toMatchObject({ done: 1, total: 2, complete: false });
    expect(half.people.map((p: Json) => [p.person.userId, p.inToday])).toEqual([[a.id, true], [b.id, false]]);
    expect((await present(owner, gym, ids.get(b)!)).status).toBe(201);
    const full = (await circle(a)).circle;
    expect(full).toMatchObject({ done: 2, complete: true, streak: { status: 'DONE_TODAY', current: 5, longest: 5 } });
    expect((await circle(b)).memberOf[0].streak.current).toBe(5);
    expect(await pushed(a)).toContain('Circle complete');
    expect(await pushed(b)).toContain('Circle complete');

    await present(owner, gym, ids.get(c)!);
    await present(owner, gym, ids.get(d)!);
    expect((await circle(c)).circle.streak).toMatchObject({ current: 1, longest: 9 });
  });

  it('pokes a homie once a day, only one who has not come yet', async () => {
    const owner = await adult('po');
    const gym = await createGym(owner.token);
    const [a, b, s] = [await withPhone('pa'), await withPhone('pb'), await adult('ps')];
    const ids = new Map<Person, string>();
    for (const p of [a, b]) ids.set(p, await activate(owner, gym, p));
    await homies(a, b);
    await outbox.flush();
    pushes.length = 0;
    expect((await post(a, '/users/me/circle/pokes', { userId: b.id })).json).toEqual({ poked: true, again: false });
    expect((await post(a, '/users/me/circle/pokes', { userId: b.id })).json).toEqual({ poked: true, again: true });
    expect(await pushed(b)).toEqual(['User poked you']);
    expect((await circle(a)).circle.people.find((p: Json) => p.person.userId === b.id).pokedByMe).toBe(true);
    expect((await post(b, '/users/me/circle/pokes', { userId: a.id })).json.poked).toBe(true); // a homie can poke the owner
    expect((await post(a, '/users/me/circle/pokes', { userId: s.id })).json.code).toBe('NOT_IN_CIRCLE');
    await present(owner, gym, ids.get(a)!);
    expect((await post(b, '/users/me/circle/pokes', { userId: a.id })).json.code).toBe('ALREADY_IN'); // a is in now
    await present(owner, gym, ids.get(b)!);
    expect((await post(a, '/users/me/circle/pokes', { userId: b.id })).json.code).toBe('ALREADY_IN');
  });

  it('keeps the day without +1 when an absent homie is removed, and a block ends it', async () => {
    const owner = await adult('ro');
    const gym = await createGym(owner.token);
    const [a, b, c] = [await adult('ra'), await adult('rb'), await adult('rc')];
    const ids = new Map<Person, string>();
    for (const p of [a, b, c]) ids.set(p, await activate(owner, gym, p));
    await homies(a, b, c);
    await homie(a, 3, -1);
    await present(owner, gym, ids.get(a)!);
    await present(owner, gym, ids.get(b)!);
    expect((await circle(a)).circle).toMatchObject({ done: 2, total: 3, complete: false });
    expect((await del(a, `/users/me/circle/members/${c.id}`)).status).toBe(204);
    expect((await circle(a)).circle).toMatchObject({ total: 2, complete: true, streak: { status: 'DONE_TODAY', current: 3 } });

    expect((await put(a, `/people/${b.id}/block`)).status).toBeLessThan(300);
    expect((await circle(a)).circle.total).toBe(1);
  });
});
