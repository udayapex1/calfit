import { randomBytes, randomInt, randomUUID } from 'node:crypto';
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
const del = (p: Person, path: string) => api('DELETE', path, { token: p.token });
const follow = (p: Person, who: Person) => put(p, `/people/${who.id}/follow`);
const bench = (p: Person, weightKg: number, extra: Json = {}) =>
  post(p, '/users/me/workouts', { exercises: [{ exercise: 'BENCH_PRESS', sets: [{ reps: 1, weightKg }] }], ...extra });
const feed = async (p: Person, query = '') => (await get(p, `/users/me/feed${query}`)).json.items as Json[];
const kinds = async (p: Person, query = '') => (await feed(p, query)).map((i) => [i.kind, i.author.username]);
const found = async (p: Person, q: string) => ((await get(p, `/users/me/people/search?q=${q}`)).json.items as Json[]).map((i) => i.username);
const notices = (p: Person, type: string) => prisma.notification.count({ where: { userId: p.id, type: type as never } });
const makeFriends = async (a: Person, b: Person) => { await follow(a, b); await follow(b, a); };
const privately = (p: Person) => patch(p, '/users/me/profile', { privacy: 'PRIVATE' });

describe('following', () => {
  it('follows a public profile at once and asks a private one', async () => {
    const [a, b, c] = [await adult('fa'), await adult('fb'), await adult('fc')];
    expect((await api('GET', `/people/${a.id}`)).status).toBe(401);
    expect((await follow(a, a)).json.code).toBe('CANNOT_FOLLOW_YOURSELF');

    expect((await follow(a, b)).json.relation).toMatchObject({ follow: 'FOLLOWING', friends: false });
    expect((await follow(a, b)).status).toBe(200); // again changes nothing
    expect((await follow(b, a)).json.relation).toMatchObject({ follow: 'FOLLOWING', followsMe: true, friends: true });
    expect(await notices(b, 'FOLLOW')).toBe(1);
    await del(a, `/people/${b.id}/follow`);
    await follow(a, b);
    expect(await notices(b, 'FOLLOW')).toBe(1); // not told again

    await privately(c);
    expect((await follow(a, c)).json.relation.follow).toBe('REQUESTED');
    expect((await get(c, '/users/me/follow-requests')).json.items).toHaveLength(1);
    expect((await get(a, `/people/${c.id}`)).json).toMatchObject({ followersCount: 0, canSeeActivity: false, stats: null, bio: null });
    expect((await post(c, `/users/me/follow-requests/${a.id}`, { accept: true })).json.relation.followsMe).toBe(true);
    expect((await post(c, `/users/me/follow-requests/${a.id}`, { accept: true })).json.code).toBe('FOLLOW_REQUEST_NOT_FOUND');
    expect((await get(a, `/people/${c.id}`)).json).toMatchObject({ followersCount: 1, canSeeActivity: true });
    expect((await get(b, `/people/${c.id}/followers`)).json.items).toEqual([]); // b does not follow c
    expect((await get(a, `/people/${c.id}/followers`)).json.items).toHaveLength(1);

    await del(c, `/people/${a.id}/follower`);
    expect((await get(a, `/people/${c.id}`)).json.relation.follow).toBe('NONE');
    await follow(b, c);
    expect((await post(c, `/users/me/follow-requests/${b.id}`, { accept: false })).status).toBe(200);
    expect((await get(b, `/people/${c.id}`)).json.relation.follow).toBe('NONE');
  });

  it('pages followers without repeating or missing anyone', async () => {
    const star = await adult('sx');
    const fans = [await adult('s1'), await adult('s2'), await adult('s3')];
    for (const f of fans) await follow(f, star);
    const one = (await get(star, `/people/${star.id}/followers?limit=2`)).json;
    const two = (await get(star, `/people/${star.id}/followers?limit=2&cursor=${one.nextCursor}`)).json;
    expect([...one.items, ...two.items].map((i: Json) => i.userId)).toEqual(fans.map((f) => f.id).reverse());
    expect(two.nextCursor).toBeNull();
  });

  it('keeps people under 18 out of everything', async () => {
    const [owner, a, kid] = [await adult('ka'), await adult('kb'), await adult('kc')];
    const gym = await createGym(owner.token);
    await activate(owner, gym, a);
    await activate(owner, gym, kid);
    await prisma.user.update({ where: { id: kid.id }, data: { dateOfBirth: new Date(`${dobFor(15)}T00:00:00.000Z`) } }); // even if wrongly public
    expect(await found(a, uname('kc'))).toEqual([]);
    expect((await get(a, '/users/me/people/suggestions')).json.items.map((i: Json) => i.userId)).not.toContain(kid.id);
    expect((await follow(a, kid)).json.code).toBe('PERSON_NOT_FOUND');
    expect((await get(a, `/people/${kid.id}`)).status).toBe(404);
    expect((await follow(kid, a)).json.code).toBe('SOCIAL_ADULTS_ONLY');
    expect((await patch(kid, '/users/me/sharing', { isDiscoverable: true })).json.code).toBe('SOCIAL_ADULTS_ONLY');
    await bench(kid, 40, { gymId: gym.id });
    expect(await feed(a, '?scope=gym')).toEqual([]);
    expect(await kinds(kid)).toEqual([['RECORD', uname('kc')]]); // only the kid sees it
  });
});

describe('finding people', () => {
  it('finds by name in my gym or when opted in, and anyone by exact username', async () => {
    const [owner, mate, me, stranger] = [await adult('pa'), await adult('pb'), await adult('pc'), await adult('p_d')];
    const gym = await createGym(owner.token);
    await activate(owner, gym, me);
    await activate(owner, gym, mate);
    expect((await get(me, '/users/me/people/search?q=a')).json.code).toBe('VALIDATION_FAILED');
    expect((await found(me, `e2e${tag}p`)).sort()).toEqual([uname('pa'), uname('pb')]);
    expect(await found(me, `@${uname('p_d').toUpperCase()}`)).toEqual([uname('p_d')]);
    expect(await found(me, `${tag}p_`)).toEqual([]); // "_" is a letter, not a wildcard

    expect((await patch(stranger, '/users/me/sharing', { isDiscoverable: true })).json).toEqual({ shareAchievements: true, shareCheckIns: false, isDiscoverable: true });
    expect(await found(me, `${tag}p_`)).toEqual([uname('p_d')]);
    await patch(stranger, '/users/me/sharing', { isDiscoverable: false });
    expect(await found(me, `${tag}p_`)).toEqual([]);
    const consents = await prisma.consentRecord.findMany({ where: { userId: stranger.id, type: 'DISCOVERY' } });
    expect(consents.map((c) => c.revokedAt !== null)).toEqual([true]);

    const suggested = async () => ((await get(me, '/users/me/people/suggestions')).json.items as Json[]).map((i) => i.username).sort();
    expect(await suggested()).toEqual([uname('pa'), uname('pb')]);
    await follow(me, mate);
    await privately(owner);
    expect(await suggested()).toEqual([]);
    expect(await found(me, `e2e${tag}p`)).toEqual([uname('pb')]);
    const text = (await get(me, `/people/${mate.id}`)).text;
    expect(text).not.toContain(mate.phone.slice(4));
    expect(text).not.toContain('dateOfBirth');
  });
});

describe('the feed', () => {
  it('shows a record to those who may see it, and takes it back', async () => {
    const [owner, a, b, c] = [await adult('ra'), await adult('rb'), await adult('rc'), await adult('rd')];
    const gym = await createGym(owner.token);
    await activate(owner, gym, a);
    await activate(owner, gym, b);
    await follow(c, a);

    await bench(a, 80, { loggedOn: day(-20) }); // old news
    expect(await feed(c)).toEqual([]);
    const id = randomUUID();
    const saved = (await bench(a, 100, { id, gymId: gym.id })).json;
    await bench(a, 100, { id, gymId: gym.id }); // sent twice
    await bench(a, 90); // no record
    const [item, ...rest] = await feed(c);
    expect(rest).toEqual([]);
    expect(item).toMatchObject({ kind: 'RECORD', isMine: false, gymName: null, likesCount: 0, author: { username: uname('rb') } });
    expect(item!.records).toEqual([{ exercise: 'BENCH_PRESS', name: 'Bench press', weightKg: 100, reps: 1, performedOn: today, verified: false, previousKg: 80 }]);
    expect(await kinds(a)).toEqual([['RECORD', uname('rb')]]);
    expect(await feed(b)).toEqual([]); // does not follow a
    expect(await kinds(b, '?scope=gym')).toEqual([['RECORD', uname('rb')]]);
    expect(await feed(c, '?scope=gym')).toEqual([]); // not in the gym

    // A verified mark shows up; a declined lift leaves the feed.
    const liftId = saved.newRecords[0].liftId as string;
    await post(a, `/users/me/lifts/${liftId}/request-verification`);
    await post(owner, `/gyms/${gym.id}/lift-requests/${liftId}/review`, { approve: true });
    expect((await feed(c))[0]!.records[0].verified).toBe(true);
    await prisma.lift.update({ where: { id: liftId }, data: { status: 'REJECTED' } });
    expect(await feed(c)).toEqual([]);
    await prisma.lift.update({ where: { id: liftId }, data: { status: 'VERIFIED' } });

    // Private: gone for strangers, still there for followers. Sharing off: gone for all others.
    await privately(a);
    expect(await feed(b, '?scope=gym')).toEqual([]);
    expect((await get(b, `/people/${a.id}/posts`)).json.items).toEqual([]);
    expect((await put(b, `/posts/${item!.postId}/like`)).json.code).toBe('POST_NOT_FOUND');
    expect(await feed(c)).toHaveLength(1);
    expect((await get(c, `/people/${a.id}`)).json.stats.records).toEqual([{ exercise: 'BENCH_PRESS', name: 'Bench press', weightKg: 100, reps: 1, performedOn: today, verified: true }]);
    await patch(a, '/users/me/sharing', { shareAchievements: false });
    expect(await feed(c)).toEqual([]);
    expect((await get(c, `/people/${a.id}`)).json.stats).toBeNull();
    await patch(a, '/users/me/sharing', { shareAchievements: true });
    expect((await del(a, `/users/me/workouts/${id}`)).status).toBe(204);
    expect(await feed(c)).toEqual([]);
  });

  it('shows check-ins to friends only, and only when shared', async () => {
    const [owner, a, b, c] = [await adult('ca'), await adult('cb'), await adult('cc'), await adult('cd')];
    const gym = await createGym(owner.token);
    const memberId = await activate(owner, gym, a);
    await makeFriends(a, b);
    await follow(c, a); // follows, but is not followed back
    const present = () => post(owner, `/gyms/${gym.id}/members/${memberId}/check-ins`);
    const undo = async (checkInId: string) =>
      expect((await post(owner, `/gyms/${gym.id}/check-ins/${checkInId}/void`, { reason: 'Was not here' })).status).toBe(200);

    const quiet = await present();
    expect(quiet.status).toBe(201);
    expect(await feed(b)).toEqual([]);
    await undo(quiet.json.checkIn.checkInId);

    await patch(a, '/users/me/sharing', { shareCheckIns: true });
    const shared = await present();
    expect(await feed(b)).toMatchObject([{ kind: 'CHECK_IN', gymName: gym.name, records: [], badge: null }]);
    expect(await feed(c)).toEqual([]);
    expect((await get(c, `/people/${a.id}/posts`)).json.items).toEqual([]);
    expect((await get(c, `/people/${a.id}`)).json.gyms).toEqual([]);
    expect((await get(b, `/people/${a.id}`)).json.gyms).toEqual([{ gymId: gym.id, name: gym.name }]);
    await del(a, `/people/${b.id}/follow`); // no longer friends
    expect(await feed(b)).toEqual([]);
    await follow(a, b);
    expect(await feed(b)).toHaveLength(1);
    await undo(shared.json.checkIn.checkInId);
    expect(await feed(b)).toEqual([]);
  });

  it('posts a badge and removes it with the badge', async () => {
    const [owner, a, b] = [await adult('ba'), await adult('bb'), await adult('bc')];
    const gym = await createGym(owner.token);
    const memberId = await activate(owner, gym, a);
    await follow(b, a);
    const date = (n: number) => new Date(`${day(n)}T00:00:00.000Z`);
    await prisma.checkIn.createMany({ data: [-6, -5, -4, -3, -2, -1].map((n) => ({ userId: a.id, gymId: gym.id, checkInDate: date(n) })) });
    await prisma.streak.create({
      data: { userId: a.id, currentStreak: 6, longestStreak: 6, totalCheckIns: 6, streakStartDate: date(-6), lastCheckInDate: date(-1) },
    });
    const res = await post(owner, `/gyms/${gym.id}/members/${memberId}/check-ins`);
    expect(res.json.newBadges).toHaveLength(2); // 3 and 7 days: the 3-day badge came later
    expect(await feed(b)).toMatchObject([{ kind: 'BADGE', badge: { threshold: 7 }, records: [] }]); // only the highest is posted
    const stats = (await get(b, `/people/${a.id}`)).json.stats;
    expect(stats.currentStreak).toBe(7);
    expect(stats.badges.map((x: Json) => x.threshold).sort((x: number, y: number) => x - y)).toEqual([3, 7]);
    await post(owner, `/gyms/${gym.id}/check-ins/${res.json.checkIn.checkInId}/void`, { reason: 'Was not here' });
    expect(await feed(b)).toEqual([]);
  });

  it('pages by time and lets the author delete', async () => {
    const [a, b] = [await adult('ga'), await adult('gb')];
    await follow(b, a);
    for (const kg of [50, 60, 70]) await bench(a, kg);
    const weights = (items: Json[]) => items.map((i) => i.records[0].weightKg);
    const one = (await get(b, '/users/me/feed?limit=2')).json;
    expect(weights(one.items)).toEqual([70, 60]);
    expect((await del(b, `/posts/${one.items[1].postId}`)).status).toBe(404);
    expect((await del(a, `/posts/${one.items[1].postId}`)).status).toBe(204); // the cursor's own post is gone
    const two = (await get(b, `/users/me/feed?limit=2&cursor=${one.nextCursor}`)).json;
    expect(weights(two.items)).toEqual([50]);
    expect(two.nextCursor).toBeNull();
    expect(weights(await feed(b))).toEqual([70, 50]);
    expect((await get(b, `/users/me/feed?cursor=${randomUUID()}`)).status).toBe(400);
  });
});

describe('likes and cheers', () => {
  it('counts a like once and tells the author once', async () => {
    const [a, b] = [await adult('la'), await adult('lb')];
    await bench(a, 70);
    const postId = (await feed(a))[0]!.postId as string;
    expect((await put(b, `/posts/${postId}/like`)).json).toEqual({ postId, likedByMe: true, likesCount: 1, myHype: 1 });
    expect((await put(b, `/posts/${postId}/like`)).json.likesCount).toBe(1);
    expect((await put(a, `/posts/${postId}/like`)).json.likesCount).toBe(2);
    expect((await del(b, `/posts/${postId}/like`)).json).toEqual({ postId, likedByMe: false, likesCount: 1, myHype: 0 });
    await put(b, `/posts/${postId}/like`);
    expect(await notices(a, 'LIKE')).toBe(1);
    expect((await put(b, '/posts/nope/like')).status).toBe(404);
  });

  it('lets friends cheer once a day', async () => {
    const [a, b] = [await adult('ha'), await adult('hb')];
    const cheer = () => post(a, `/people/${b.id}/cheer`, { kind: 'STRONG' });
    await follow(a, b);
    expect((await cheer()).json.code).toBe('NOT_FRIENDS');
    await follow(b, a);
    expect((await get(a, `/people/${b.id}`)).json.canCheer).toBe(true);
    expect((await post(a, `/people/${b.id}/cheer`, { kind: 'my own words' })).status).toBe(400);
    expect((await cheer()).json).toEqual({ sent: true });
    expect((await cheer()).json.code).toBe('ALREADY_CHEERED');
    expect((await get(a, `/people/${b.id}`)).json.canCheer).toBe(false);
    expect(await notices(b, 'CHEER')).toBe(1);
  });
});

describe('blocking and reporting', () => {
  it('hides each from the other everywhere', async () => {
    const [owner, a, b] = [await adult('xa'), await adult('xb'), await adult('xc')];
    const gym = await createGym(owner.token);
    await activate(owner, gym, a);
    await activate(owner, gym, b);
    await makeFriends(a, b);
    await bench(a, 100, { gymId: gym.id });
    await bench(b, 90, { gymId: gym.id });
    const board = async (p: Person) => ((await get(p, `/gyms/${gym.id}/leaderboard?exercise=BENCH_PRESS`)).json.items as Json[]).map((i) => [i.rank, i.username]);
    expect(await board(b)).toEqual([[1, uname('xb')], [2, uname('xc')]]);

    expect((await put(a, `/people/${b.id}/block`)).status).toBe(204);
    for (const [me, other] of [[a, b], [b, a]] as const) {
      const name = uname(other === a ? 'xb' : 'xc');
      expect((await get(me, `/people/${other.id}`)).status).toBe(404);
      expect((await follow(me, other)).json.code).toBe('PERSON_NOT_FOUND');
      expect(await found(me, name)).toEqual([]);
      expect((await feed(me)).filter((i) => !i.isMine)).toEqual([]);
      expect((await feed(me, '?scope=gym')).filter((i) => !i.isMine)).toEqual([]);
      expect(await board(me)).toEqual([[1, uname(me === a ? 'xb' : 'xc')]]);
    }
    expect((await board(owner)).length).toBe(2);
    expect((await get(a, '/users/me/blocked')).json.items).toMatchObject([{ userId: b.id }]);
    expect((await get(b, '/users/me/blocked')).json.items).toEqual([]);
    await del(a, `/people/${b.id}/block`);
    expect((await get(a, `/people/${b.id}`)).json.relation).toMatchObject({ follow: 'NONE', followsMe: false });
  });

  it('takes reports to the admin, who can remove a post or suspend a person', async () => {
    const [a, b, c] = [await adult('ya'), await adult('yb'), await adult('yc')];
    await bench(a, 100);
    const postId = (await feed(a))[0]!.postId as string;
    const report = (p: Person, path: string) => post(p, `${path}/report`, { reason: 'SPAM', details: 'Fake' });
    expect((await report(a, `/posts/${postId}`)).status).toBe(404); // one's own
    expect((await report(b, `/posts/${postId}`)).json).toEqual({ received: true });
    expect((await report(b, `/posts/${postId}`)).json).toEqual({ received: true });
    await report(c, `/posts/${postId}`);

    expect((await api('GET', '/internal/admin/reports')).status).toBe(401);
    const list = async () =>
      ((await api('GET', '/internal/admin/reports?limit=100', { admin: true })).json.items as Json[]).filter((r) => [postId, a.id].includes(r.targetId));
    const [first, ...others] = await list();
    expect(others).toHaveLength(1);
    expect(first).toMatchObject({ targetType: 'POST', reason: 'SPAM', reporter: { username: uname('yb') }, target: { kind: 'RECORD', author: { id: a.id } } });
    const answer = (id: string, body: Json) => api('PATCH', `/internal/admin/reports/${id}`, { admin: true, body });
    expect((await answer(first!.id, { action: 'REMOVE_POST' })).json).toEqual({ action: 'REMOVE_POST', resolved: 2 });
    expect((await answer(first!.id, { action: 'DISMISS' })).json.code).toBe('REPORT_ALREADY_RESOLVED');
    expect(await feed(a)).toEqual([]);

    await put(b, `/people/${a.id}/block`);
    expect((await report(b, `/people/${a.id}`)).json).toEqual({ received: true }); // also after blocking
    const [person] = await list();
    expect((await answer(person!.id, { action: 'SUSPEND_USER', note: 'Fake lifts' })).status).toBe(200);
    expect((await get(a, '/users/me/fitness')).json.code).toBe('ACCOUNT_SUSPENDED');
    expect((await get(c, `/people/${a.id}`)).status).toBe(404);
    expect((await api('PATCH', `/internal/admin/users/${a.id}/status`, { admin: true, body: { status: 'ACTIVE', reason: 'A mistake' } })).status).toBe(200);
    expect((await get(a, '/users/me/fitness')).status).toBe(200);
  });

  it('leaves nothing of a deleted account behind', async () => {
    const [a, b] = [await adult('za'), await adult('zb')];
    await makeFriends(a, b);
    await bench(a, 100);
    await bench(b, 100);
    for (const p of await feed(a)) await put(a, `/posts/${p.postId}/like`);
    await post(a, `/people/${b.id}/cheer`, { kind: 'PROUD' });
    expect(await prisma.notification.count({ where: { userId: b.id } })).toBe(4); // follow, record, like, cheer
    expect((await api('DELETE', '/users/me', { token: a.token, body: { confirm: 'DELETE' } })).status).toBe(204);
    expect(await prisma.notification.count({ where: { userId: b.id } })).toBe(0);
    expect((await feed(b)).map((i) => [i.isMine, i.likesCount])).toEqual([[true, 0]]);
    expect((await get(b, `/people/${b.id}`)).json).toMatchObject({ followersCount: 0, followingCount: 0 });
  });
});
