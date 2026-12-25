import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

const del = (p: Person, path: string) => api('DELETE', path, { token: p.token });
const chats = async (p: Person) => (await get(p, '/users/me/chats')).json;
const say = (p: Person, chatId: string, text: string) => post(p, `/users/me/chats/${chatId}/messages`, { text });
async function homies(owner: Person, ...people: Person[]) {
  for (const p of people) {
    const sent = await post(owner, '/users/me/circle/invites', { userId: p.id });
    expect((await post(p, `/users/me/circle/invites/${sent.json.inviteId}`, { accept: true })).status).toBe(200);
  }
}

describe('direct chats', () => {
  it('is open to friends only, pushes each message and counts what is unread', async () => {
    const [a, b, s] = [await withPhone('da'), await withPhone('db'), await adult('ds')];
    expect((await post(a, '/users/me/chats/direct', { userId: b.id })).json.code).toBe('CANNOT_MESSAGE');
    await makeFriends(a, b);
    const chat = await post(a, '/users/me/chats/direct', { userId: b.id });
    expect(chat.status).toBe(200);
    expect(chat.json).toMatchObject({ kind: 'DIRECT', person: { userId: b.id }, last: null, unread: 0 });
    expect((await post(b, '/users/me/chats/direct', { userId: a.id })).json.chatId).toBe(chat.json.chatId); // one per pair
    expect((await chats(a)).items).toEqual([]); // listed after the first message

    await outbox.flush();
    pushes.length = 0;
    const sent = await say(a, chat.json.chatId, 'Leg day?');
    expect(sent.status).toBe(201);
    expect(sent.json).toMatchObject({ kind: 'TEXT', body: 'Leg day?', isMine: true, sender: { userId: a.id } });
    expect(await pushed(b)).toEqual(['User da']);
    expect(await prisma.notification.count({ where: { userId: b.id, type: 'MESSAGE' } })).toBe(0); // never in the bell list
    expect((await chats(b))).toMatchObject({ unread: 1, items: [{ chatId: chat.json.chatId, unread: 1, last: { text: 'Leg day?', isMine: false } }] });
    expect((await chats(a)).items[0].last.text).toBe('You: Leg day?');

    const first = (await get(b, `/users/me/chats/${chat.json.chatId}/messages`)).json;
    expect(first.items.map((m: Json) => m.body)).toEqual(['Leg day?']);
    await say(b, chat.json.chatId, 'Always');
    const newer = (await get(a, `/users/me/chats/${chat.json.chatId}/messages?after=${encodeURIComponent(first.items[0].createdAt)}`)).json;
    expect(newer.items.map((m: Json) => m.body)).toEqual(['Always']);
    expect((await post(b, `/users/me/chats/${chat.json.chatId}/read`)).status).toBe(204);
    expect((await chats(b)).unread).toBe(0);
    expect((await get(b, '/users/me/chats/unread')).json).toEqual({ unread: 0 });

    expect((await get(s, `/users/me/chats/${chat.json.chatId}/messages`)).json.code).toBe('CHAT_NOT_FOUND');
    expect((await say(s, chat.json.chatId, 'hi')).json.code).toBe('CHAT_NOT_FOUND');
    expect((await post(a, `/users/me/chats/${chat.json.chatId}/messages`, {})).status).toBe(400);

    expect((await put(b, `/people/${a.id}/block`)).status).toBeLessThan(300);
    expect((await chats(a)).items).toEqual([]);
    expect((await say(a, chat.json.chatId, 'hello?')).json.code).toBe('CHAT_NOT_FOUND');
  });

  it('opens for homies and streak partners too', async () => {
    const [a, b, c] = [await adult('ha'), await adult('hb'), await adult('hc')];
    await homies(a, b);
    expect((await post(b, '/users/me/chats/direct', { userId: a.id })).status).toBe(200);
    const code = await post(a, '/users/me/buddies/code');
    await post(c, '/users/me/buddies/join', { code: code.json.code });
    expect((await post(c, '/users/me/chats/direct', { userId: a.id })).status).toBe(200);
  });
});

describe('the homies chat', () => {
  it('follows the circle: joins, removals and leaving show in it', async () => {
    const [a, b, c] = [await withPhone('ga'), await withPhone('gb'), await adult('gc')];
    expect((await chats(a)).items).toEqual([]); // no homie, no chat
    await homies(a, b, c);
    const mine = (await chats(a)).items;
    expect(mine).toMatchObject([{ kind: 'HOMIES', owner: { userId: a.id }, size: 3 }]);
    const chatId = mine[0].chatId as string;
    expect((await chats(b)).items.map((i: Json) => i.chatId)).toEqual([chatId]);

    await outbox.flush();
    pushes.length = 0;
    await say(b, chatId, 'Who is in today?');
    expect(await pushed(a)).toEqual(['Homies']);
    const lines = (await get(c, `/users/me/chats/${chatId}/messages`)).json.items;
    expect(lines.map((m: Json) => [m.kind, m.body])).toEqual([['SYSTEM', 'User joined'], ['SYSTEM', 'User joined'], ['TEXT', 'Who is in today?']]);

    expect((await get(c, `/users/me/chats/${chatId}`)).json).toMatchObject({ chatId, kind: 'HOMIES', size: 3, unread: 3 });
    expect((await del(a, `/users/me/circle/members/${c.id}`)).status).toBe(204);
    expect((await get(c, `/users/me/chats/${chatId}`)).json.code).toBe('CHAT_NOT_FOUND');
    expect((await get(c, `/users/me/chats/${chatId}/messages`)).json.code).toBe('CHAT_NOT_FOUND');
    expect((await chats(c)).items).toEqual([]);
    expect((await del(b, `/users/me/circle/memberships/${a.id}`)).status).toBe(204);
    const after = (await get(a, `/users/me/chats/${chatId}/messages`));
    expect(after.json.code).toBe('CHAT_NOT_FOUND'); // a circle with nobody left has no chat
    const notes = await prisma.message.findMany({ where: { chatId, kind: 'SYSTEM' }, orderBy: { createdAt: 'asc' }, select: { body: true } });
    expect(notes.map((n) => n.body)).toEqual(['User joined', 'User joined', 'User removed User', 'User left']);
  });

  it('goes away with a deleted account, with its messages and one-to-one chats', async () => {
    const [a, b, c] = [await adult('da1'), await adult('db1'), await adult('dc1')];
    await homies(a, b);
    await makeFriends(b, c);
    const group = (await chats(a)).items[0].chatId as string;
    const pair = (await post(b, '/users/me/chats/direct', { userId: c.id })).json.chatId as string;
    await say(b, group, 'Hi all');
    await say(b, pair, 'Hi C');
    await say(c, pair, 'Hi B');

    expect((await api('DELETE', '/users/me', { token: b.token, body: { confirm: 'DELETE' } })).status).toBeLessThan(300);
    expect(await prisma.message.count({ where: { senderId: b.id } })).toBe(0);
    expect(await prisma.chat.count({ where: { id: pair } })).toBe(0);
    expect(await prisma.circleMember.count({ where: { OR: [{ ownerId: b.id }, { memberId: b.id }] } })).toBe(0);
    expect((await chats(c)).items).toEqual([]);
    expect((await get(a, `/users/me/chats/${group}/messages`)).json.code).toBe('CHAT_NOT_FOUND'); // nobody left in the circle
  });
});
