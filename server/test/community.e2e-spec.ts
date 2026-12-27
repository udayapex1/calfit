import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { ALLOWED_TEST_DATABASES, E2E_ADMIN_API_KEY } from './support/e2e-env.js';

// The database guard already ran (see test/support/e2e-setup.ts) before this file was loaded.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let app: INestApplication;
let prisma: PrismaService;
let baseUrl = '';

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
      await prisma.comment.deleteMany({ where: { authorId: { in: ids } } });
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

const del = (p: Person, path: string) => api('DELETE', path, { token: p.token });

const present = (owner: Person, gym: Json, memberId: string) => post(owner, `/gyms/${gym.id}/members/${memberId}/check-ins`);

describe('the gym community', () => {
  it('shows members and mutuals, and runs one chat the owner can close to members', async () => {
    const owner = await adult('co');
    const [a, b, c] = [await adult('ca'), await adult('cb'), await adult('cc')];
    const gym = await createGym(owner.token, 'Community Gym');
    const aRow = await activate(owner, gym, a);
    await activate(owner, gym, b);
    await makeFriends(a, b);

    const page = await get(a, `/gyms/${gym.id}/community`);
    expect(page.status).toBe(200);
    expect(page.json).toMatchObject({ gym: { gymId: gym.id }, memberCount: 3, mutuals: { count: 1 }, isAdmin: false, isOwner: false, chat: { allowed: true, canWrite: true, unread: 0 } });
    expect((await get(c, `/gyms/${gym.id}/community`)).json.code).toBe('GYM_NOT_FOUND');
    expect((await get(owner, `/gyms/${gym.id}/community`)).json).toMatchObject({ isAdmin: true, isOwner: true });

    // Members: my mutual first, everyone with a streak and whether they are in today.
    expect((await present(owner, gym, aRow)).status).toBeLessThan(300);
    const members = (await get(b, `/gyms/${gym.id}/community/members`)).json;
    expect(members.total).toBe(3);
    expect(members.items[0]).toMatchObject({ person: { userId: a.id }, mutual: true, inToday: true, role: 'MEMBER' });
    expect(members.items.find((m: Json) => m.person.userId === owner.id).role).toBe('OWNER');

    // The chat.
    const said = await post(a, `/gyms/${gym.id}/community/messages`, { text: 'Who is training legs at 7?' });
    expect(said.status).toBe(201);
    await post(owner, `/gyms/${gym.id}/community/messages`, { text: 'Gym opens at 6 tomorrow' });
    const lines = (await get(b, `/gyms/${gym.id}/community/messages`)).json.items as Json[];
    expect(lines.map((m) => [m.body, m.role, m.mutual])).toEqual([['Who is training legs at 7?', 'MEMBER', true], ['Gym opens at 6 tomorrow', 'OWNER', false]]);
    expect((await get(b, `/gyms/${gym.id}/community`)).json.chat.unread).toBe(2);
    expect((await post(b, `/gyms/${gym.id}/community/read`)).status).toBe(204);
    expect((await get(b, `/gyms/${gym.id}/community`)).json.chat.unread).toBe(0);
    expect((await get(c, `/gyms/${gym.id}/community/messages`)).status).toBe(404);
    // Not through the chats routes.
    const chat = await prisma.chat.findUniqueOrThrow({ where: { gymId: gym.id } });
    expect((await get(a, `/users/me/chats/${chat.id}/messages`)).json.code).toBe('CHAT_NOT_FOUND');
    expect(((await get(a, '/users/me/chats')).json.items as Json[]).some((x) => x.chatId === chat.id)).toBe(false);

    // The owner closes it to members.
    expect((await put(a, `/gyms/${gym.id}/community/chat`, { allowed: false })).json.code).toBe('NOT_GYM_ADMIN');
    expect((await put(owner, `/gyms/${gym.id}/community/chat`, { allowed: false })).json).toEqual({ allowed: false });
    expect((await post(a, `/gyms/${gym.id}/community/messages`, { text: 'hello?' })).json.code).toBe('COMMUNITY_CHAT_CLOSED');
    expect((await get(a, `/gyms/${gym.id}/community`)).json.chat).toMatchObject({ allowed: false, canWrite: false });
    expect((await post(owner, `/gyms/${gym.id}/community/messages`, { text: 'Owner only for now' })).status).toBe(201);
    expect(((await get(a, `/gyms/${gym.id}/community/messages`)).json.items as Json[]).some((m) => m.body === 'Only the owner and trainers can write here now')).toBe(true);
    await put(owner, `/gyms/${gym.id}/community/chat`, { allowed: true });

    // A report hides it for the reporter; the owner can take it away for all.
    const id = said.json.messageId as string;
    expect((await post(a, `/gyms/${gym.id}/community/messages/${id}/report`)).status).toBe(404); // not my own
    expect((await post(b, `/gyms/${gym.id}/community/messages/${id}/report`)).json).toEqual({ received: true });
    expect(((await get(b, `/gyms/${gym.id}/community/messages`)).json.items as Json[]).some((m) => m.messageId === id)).toBe(false);
    expect(((await get(owner, `/gyms/${gym.id}/community/messages`)).json.items as Json[]).some((m) => m.messageId === id)).toBe(true);
    expect((await del(b, `/gyms/${gym.id}/community/messages/${id}`)).status).toBe(404); // not hers
    expect((await del(owner, `/gyms/${gym.id}/community/messages/${id}`)).status).toBe(204);
    expect(((await get(owner, `/gyms/${gym.id}/community/messages`)).json.items as Json[]).some((m) => m.messageId === id)).toBe(false);

    // A block hides their messages.
    await post(a, `/gyms/${gym.id}/community/messages`, { text: 'Spotter needed' });
    expect((await put(b, `/people/${a.id}/block`)).status).toBeLessThan(300);
    expect(((await get(b, `/gyms/${gym.id}/community/messages`)).json.items as Json[]).some((m) => m.body === 'Spotter needed')).toBe(false);
    expect(((await get(b, `/gyms/${gym.id}/community/members`)).json.items as Json[]).some((m) => m.person.userId === a.id)).toBe(false);
  });
});

describe('group challenges', () => {
  it('runs a gym challenge everyone in the gym can join, and a friends one only friends see', async () => {
    const owner = await adult('go');
    const [a, b, c] = [await adult('ga'), await adult('gb'), await adult('gc')];
    const gym = await createGym(owner.token, 'Challenge Gym');
    await activate(owner, gym, a);
    const bRow = await activate(owner, gym, b);

    expect((await post(a, '/users/me/group-challenges', { scope: 'GYM', gymId: gym.id, kind: 'CHECK_INS', goal: 7, days: 7 })).status).toBe(400); // one rest day a week
    expect((await post(c, '/users/me/group-challenges', { scope: 'GYM', gymId: gym.id, kind: 'CHECK_INS', goal: 5, days: 7 })).json.code).toBe('GYM_NOT_FOUND');
    const made = await post(a, '/users/me/group-challenges', { scope: 'GYM', gymId: gym.id, kind: 'CHECK_INS', goal: 6, days: 7 });
    expect(made.status).toBe(201);
    expect(made.json).toMatchObject({ title: '6 check-ins', scope: 'GYM', gymName: expect.stringContaining('Challenge Gym'), daysLeft: 7, status: 'ACTIVE', mine: true, joined: true, memberCount: 1 });
    const id = made.json.challengeId as string;

    const seen = (await get(b, `/users/me/group-challenges?gymId=${gym.id}`)).json.items as Json[];
    expect(seen).toMatchObject([{ challengeId: id, joined: false }]);
    expect((await get(c, `/group-challenges/${id}`)).json.code).toBe('CHALLENGE_NOT_FOUND');
    expect((await post(b, `/group-challenges/${id}/join`)).json).toMatchObject({ joined: true, memberCount: 2 });
    expect((await present(owner, gym, bRow)).status).toBeLessThan(300);
    const board = (await get(a, `/group-challenges/${id}`)).json.board as Json[];
    expect(board.map((r) => [r.person.userId, r.value])).toEqual([[b.id, 1], [a.id, 0]]);
    expect((await get(owner, `/gyms/${gym.id}/community`)).json.activeChallenges).toBe(1);

    expect((await del(a, `/group-challenges/${id}/join`)).status).toBe(404); // the creator deletes instead
    expect((await del(b, `/group-challenges/${id}/join`)).status).toBe(204);
    expect((await del(b, `/group-challenges/${id}`)).status).toBe(404);

    // Friends only.
    await makeFriends(a, c);
    const lift = await post(a, '/users/me/group-challenges', { scope: 'FRIENDS', kind: 'LIFT', exercise: 'SQUAT', days: 14 });
    expect(lift.status).toBe(201);
    expect(lift.json.title).toBe('Best squat');
    expect(((await get(c, '/users/me/group-challenges')).json.items as Json[]).map((x) => x.challengeId)).toEqual([lift.json.challengeId]);
    expect(((await get(b, '/users/me/group-challenges')).json.items as Json[]).map((x) => x.challengeId)).toEqual([id]);
    expect((await get(b, `/group-challenges/${lift.json.challengeId}`)).status).toBe(404);

    expect((await del(a, `/group-challenges/${id}`)).status).toBe(204);
    expect((await get(b, `/group-challenges/${id}`)).status).toBe(404);
  });
});

describe('hype', () => {
  it('keeps one hype per person, from 1 to 3', async () => {
    const [a, b] = [await adult('ha'), await adult('hb')];
    await makeFriends(a, b);
    const made = await post(a, '/posts', { caption: 'New squat PR' });
    expect(made.status).toBe(201);
    const postId = made.json.postId as string;
    expect((await put(b, `/posts/${postId}/like`, { level: 4 })).status).toBe(400);
    expect((await put(b, `/posts/${postId}/like`, { level: 3 })).json).toMatchObject({ likedByMe: true, likesCount: 1, myHype: 3 });
    expect((await put(b, `/posts/${postId}/like`, { level: 1 })).json).toMatchObject({ likesCount: 1, myHype: 1 });
    expect((await put(b, `/posts/${postId}/like`)).json).toMatchObject({ myHype: 1 });
    expect((await get(b, `/posts/${postId}`)).json).toMatchObject({ myHype: 1, likedByMe: true });
    expect((await del(b, `/posts/${postId}/like`)).json).toMatchObject({ likedByMe: false, likesCount: 0, myHype: 0 });
  });
});

describe('gym posts', () => {
  it('shows what the owner posts as the gym to its members only, without buzzing the owner', async () => {
    const owner = await adult('po');
    const [a, outsider] = [await adult('pa'), await adult('px')];
    const gym = await createGym(owner.token, 'Post Gym');
    await activate(owner, gym, a);

    expect((await post(a, `/gyms/${gym.id}/posts`, { caption: 'Not mine to post' })).status).toBe(403);
    const made = await post(owner, `/gyms/${gym.id}/posts`, { caption: 'New squat racks are in!' });
    expect(made.status).toBe(201);
    expect(made.json).toMatchObject({ kind: 'GYM', caption: 'New squat racks are in!', byGym: { gymId: gym.id, name: gym.name } });
    const id = made.json.postId as string;

    // Both feeds of a member show it, whatever they follow.
    for (const scope of ['following', 'gym']) {
      const feed = (await get(a, `/users/me/feed?scope=${scope}`)).json.items as Json[];
      expect(feed.find((p) => p.postId === id)?.byGym?.name).toBe(gym.name);
    }
    expect(((await get(outsider, '/users/me/feed?scope=following')).json.items as Json[]).some((p) => p.postId === id)).toBe(false);
    expect((await get(outsider, `/posts/${id}`)).status).toBe(404);
    // Not on the owner's own profile.
    expect(((await get(a, `/people/${owner.id}/posts`)).json.items as Json[] | undefined ?? []).some((p) => p.postId === id)).toBe(false);

    // Members hype and comment; the owner gets no push for it and sees the counts on the dashboard.
    expect((await put(a, `/posts/${id}/like`, { level: 2 })).status).toBe(200);
    expect((await post(a, `/posts/${id}/comments`, { body: 'Finally!' })).status).toBe(201);
    expect(await prisma.notification.count({ where: { userId: owner.id, type: { in: ['LIKE', 'COMMENT'] } } })).toBe(0);
    const mine = (await get(owner, `/gyms/${gym.id}/posts`)).json.items as Json[];
    expect(mine.map((p) => [p.postId, p.likesCount, p.commentsCount])).toEqual([[id, 1, 1]]);
    expect((await get(a, `/gyms/${gym.id}/posts`)).status).toBe(403);

    expect((await del(a, `/gyms/${gym.id}/posts/${id}`)).status).toBe(403);
    expect((await del(owner, `/gyms/${gym.id}/posts/${id}`)).status).toBe(204);
    expect(((await get(a, '/users/me/feed?scope=following')).json.items as Json[]).some((p) => p.postId === id)).toBe(false);
    expect((await del(owner, `/gyms/${gym.id}/posts/${id}`)).status).toBe(404);
  });
});

describe('search', () => {
  it('finds people at other gyms only when they joined the city board, also by gym name', async () => {
    const [me, them] = [await adult('sm'), await adult('st')];
    const theirs = await createGym((await adult('so')).token, 'Faraway Barbell');
    await prisma.gymMember.create({ data: { gymId: theirs.id, userId: them.id, role: 'MEMBER', status: 'ACTIVE' } });
    const name = (await prisma.user.findUniqueOrThrow({ where: { id: them.id } })).name!;
    const found = async (q: string) => ((await get(me, `/users/me/people/search?q=${encodeURIComponent(q)}`)).json.items as Json[]).some((p) => p.userId === them.id);

    expect(await found(name)).toBe(false);
    expect(await found('Faraway Barbell')).toBe(false);
    await prisma.user.update({ where: { id: them.id }, data: { cityBoard: true } });
    expect(await found(name)).toBe(true);
    expect(await found('Faraway Barbell')).toBe(true);
    // A private profile stays hidden.
    await prisma.user.update({ where: { id: them.id }, data: { privacy: 'PRIVATE' } });
    expect(await found(name)).toBe(false);
  });
});
