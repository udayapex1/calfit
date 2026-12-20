import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { ALLOWED_TEST_DATABASES } from './support/e2e-env.js';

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

async function api(method: string, path: string, opts: { body?: unknown; token?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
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

async function createGym(token: string, name = 'Lift Gym'): Promise<Json> {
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

const bench = (weightKg: number, reps = 1) => ({ exercise: 'BENCH_PRESS', sets: [{ reps, weightKg }] });
const log = (p: Person, body: Json) => api('POST', '/users/me/workouts', { token: p.token, body });
const board = async (p: Person, gym: Json, query = 'exercise=BENCH_PRESS') => (await api('GET', `/gyms/${gym.id}/leaderboard?${query}`, { token: p.token })).json;
const ranks = (b: Json) => (b.items as Json[]).map((i) => [i.rank, i.username, i.weightKg, i.reps, i.verified]);

describe('logging workouts', () => {
  it('adds up volume, finds records and takes them back when a workout is deleted', async () => {
    const me = await adult('a');
    expect((await api('GET', '/users/me/fitness')).status).toBe(401);
    expect((await api('GET', '/users/me/fitness', { token: me.token })).json).toMatchObject({ totalWorkouts: 0, totalVolumeKg: 0, records: [] });

    const first = await log(me, {
      title: '  Push   day ', durationMin: 45, loggedOn: day(-3),
      exercises: [
        { exercise: 'BENCH_PRESS', sets: [{ reps: 10, weightKg: 60 }, { reps: 5, weightKg: 80 }] },
        { exercise: 'BENCH_PRESS', sets: [{ reps: 3, weightKg: 82.5 }] },
        { name: 'Cable fly', sets: [{ reps: 12, weightKg: 15 }] },
        { exercise: 'SQUAT', sets: [{ reps: 20, weightKg: 0 }] },
      ],
    });
    expect(first.status).toBe(201);
    expect(first.json.workout).toMatchObject({ title: 'Push day', loggedOn: day(-3), totalVolumeKg: 1427.5, setsCount: 5, gymId: null });
    expect(first.json.newRecords).toHaveLength(1); // not the named exercise, not bodyweight squats
    expect(first.json.newRecords[0]).toMatchObject({ exercise: 'BENCH_PRESS', weightKg: 82.5, reps: 3, previous: null, status: 'SELF_REPORTED', canRequestVerification: false });

    expect((await log(me, { exercises: [bench(80, 8)] })).json.newRecords).toEqual([]);
    const typo = await log(me, { exercises: [bench(900)] });
    expect(typo.json.newRecords[0].previous).toMatchObject({ weightKg: 82.5 });
    expect((await log(me, { exercises: [bench(90)] })).json.newRecords).toEqual([]);

    const removed = `/users/me/workouts/${typo.json.workout.workoutId}`;
    const stranger = await adult('b');
    expect((await api('DELETE', removed, { token: stranger.token })).json.code).toBe('WORKOUT_NOT_FOUND');
    expect((await api('GET', removed, { token: stranger.token })).status).toBe(404);
    expect((await api('DELETE', removed, { token: me.token })).status).toBe(204);
    expect((await api('DELETE', removed, { token: me.token })).status).toBe(404);

    const fitness = (await api('GET', '/users/me/fitness', { token: me.token })).json;
    expect(fitness).toMatchObject({ totalWorkouts: 3, totalVolumeKg: 2157.5 });
    expect(fitness.records).toHaveLength(1);
    expect(fitness.records[0]).toMatchObject({ weightKg: 90, previous: { weightKg: 82.5 } });
    expect(fitness.weeks).toHaveLength(8);
    expect((fitness.weeks as Json[]).reduce((n, w) => n + w.workouts, 0)).toBe(3);
    const history = (await api('GET', '/users/me/records/BENCH_PRESS', { token: me.token })).json;
    expect([history.timesLogged, (history.history as Json[]).map((l) => l.weightKg)]).toEqual([3, [90, 82.5]]);
    expect((await api('GET', '/users/me/records/nope', { token: me.token })).status).toBe(400);

    const one = (await api('GET', '/users/me/workouts?limit=2', { token: me.token })).json;
    const two = (await api('GET', `/users/me/workouts?limit=2&cursor=${one.nextCursor}`, { token: me.token })).json;
    expect([one.items.length, two.items.length, two.nextCursor, two.items[0].title]).toEqual([2, 1, null, 'Push day']);
    expect((await api('GET', `/users/me/workouts?cursor=${one.nextCursor}`, { token: stranger.token })).status).toBe(400);
  });

  it('saves a repeated request once, and refuses bad dates, foreign gyms and floods', async () => {
    const me = await adult('c');
    const other = await adult('d');
    const body = { id: randomUUID(), exercises: [bench(70, 5)] };
    const twice = await Promise.all([log(me, body), log(me, body), log(me, body)]);
    expect(twice.map((r) => [r.status, r.json.workout.workoutId, r.json.newRecords.length])).toEqual(Array(3).fill([201, body.id, 1]));
    expect(await prisma.workoutLog.count({ where: { userId: me.id } })).toBe(1);
    expect((await log(other, body)).json.code).toBe('WORKOUT_ID_TAKEN');

    for (const loggedOn of [day(1), day(-366), '2026-02-30']) expect((await log(me, { loggedOn, exercises: [bench(50)] })).status).toBe(400);
    const gym = await createGym(other.token);
    expect((await log(me, { gymId: gym.id, exercises: [bench(50)] })).json.code).toBe('GYM_NOT_FOUND');

    const many = await Promise.all(Array.from({ length: 12 }, () => log(me, { exercises: [bench(50)] })));
    expect(many.filter((r) => r.status === 201)).toHaveLength(9);
    expect(many.find((r) => r.status !== 201)!.json.code).toBe('TOO_MANY_WORKOUTS');
  });
});

describe('a gym and its lifts', () => {
  it('ranks active people, hides private profiles, and lets only staff confirm a lift of someone else', async () => {
    const [owner, anna, ben, cara, outsider] = await Promise.all(['o', 'an', 'be', 'ca', 'ou'].map((l) => adult(l))) as [Person, Person, Person, Person, Person];
    const gym = await createGym(owner.token);
    await activate(owner, gym, anna);
    const benRow = await activate(owner, gym, ben);
    await activate(owner, gym, cara);
    const lift = async (p: Person, kg: number, reps = 1) => (await log(p, { gymId: gym.id, exercises: [bench(kg, reps)] })).json.newRecords[0] as Json;
    await lift(anna, 60);
    const annas = await lift(anna, 100, 2);
    const bens = await lift(ben, 100, 2);
    await lift(cara, 120);
    await log(anna, { exercises: [bench(150)] }); // not lifted at this gym
    const owners = await lift(owner, 90);

    const open = ranks(await board(ben, gym));
    expect(open.map((r) => [r[0], r[2]])).toEqual([[1, 120], [2, 100], [2, 100], [4, 90]]); // equal lifts share a rank
    expect(open.slice(1, 3).map((r) => r[1]).sort()).toEqual([uname('an'), uname('be')]);
    expect((await api('GET', `/gyms/${gym.id}/leaderboard?exercise=BENCH_PRESS`, { token: outsider.token })).json.code).toBe('GYM_NOT_FOUND');
    expect((await api('GET', `/gyms/${gym.id}/leaderboard`, { token: ben.token })).status).toBe(400);

    // A private profile disappears for others and still sees itself.
    expect((await api('PATCH', '/users/me/profile', { token: cara.token, body: { privacy: 'PRIVATE' } })).status).toBe(200);
    const without = await board(ben, gym);
    expect(JSON.stringify(without)).not.toContain(uname('ca'));
    expect([without.items[0].rank, without.me]).toMatchObject([1, { rank: 1, isMe: true, weightKg: 100 }]);
    expect((await board(cara, gym)).me).toMatchObject({ rank: 1, weightKg: 120 });

    // Verification.
    const ask = (p: Person, id: string) => api('POST', `/users/me/lifts/${id}/request-verification`, { token: p.token });
    const review = (p: Person, id: string, approve: boolean) => api('POST', `/gyms/${gym.id}/lift-requests/${id}/review`, { token: p.token, body: { approve } });
    expect((await ask(ben, annas.liftId)).json.code).toBe('LIFT_NOT_FOUND');
    expect((await review(owner, annas.liftId, true)).json.code).toBe('LIFT_ALREADY_REVIEWED'); // not asked for
    expect((await ask(anna, annas.liftId)).json).toMatchObject({ status: 'PENDING', canRequestVerification: false });
    expect((await ask(anna, annas.liftId)).status).toBe(200);
    expect((await ask(ben, bens.liftId)).status).toBe(200);
    expect((await ask(owner, owners.liftId)).status).toBe(200);
    expect((await api('GET', `/gyms/${gym.id}/lift-requests`, { token: ben.token })).json.code).toBe('GYM_FORBIDDEN');
    expect((await review(ben, annas.liftId, true)).json.code).toBe('GYM_FORBIDDEN');
    const queue = (await api('GET', `/gyms/${gym.id}/lift-requests`, { token: owner.token })).json;
    expect((queue.items as Json[]).map((i) => i.user.username)).toEqual([uname('an'), uname('be')]);
    expect(JSON.stringify(queue)).not.toContain(anna.phone.slice(3));
    expect((await review(owner, owners.liftId, true)).json.code).toBe('GYM_FORBIDDEN');

    const answers = await Promise.all([review(owner, annas.liftId, true), review(owner, annas.liftId, true)]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await review(owner, bens.liftId, false)).json).toEqual({ liftId: bens.liftId, status: 'REJECTED' });
    expect(await prisma.notification.count({ where: { userId: anna.id, type: 'LIFT_REVIEWED' } })).toBe(1);
    expect((await ask(ben, bens.liftId)).json.code).toBe('LIFT_ALREADY_REVIEWED');

    expect(ranks(await board(ben, gym))).toEqual([[1, uname('an'), 100, 2, true], [2, uname('o'), 90, 1, false]]);
    expect(ranks(await board(ben, gym, 'exercise=BENCH_PRESS&verified=true'))).toEqual([[1, uname('an'), 100, 2, true]]);
    expect((await api('GET', '/users/me/fitness', { token: ben.token })).json.records[0]).toMatchObject({ weightKg: 100, status: 'REJECTED' });

    // Leaving the gym takes a person off its leaderboard.
    await lift(ben, 95);
    expect(ranks(await board(anna, gym)).map((r) => r[1])).toContain(uname('be'));
    await prisma.gymMember.update({ where: { id: benRow }, data: { status: 'REMOVED', removedAt: new Date() } });
    expect(ranks(await board(anna, gym)).map((r) => r[1])).not.toContain(uname('be'));
  });

  it('keeps logging open in a suspended gym, but not confirming; and deletes lifts with the account', async () => {
    const owner = await adult('p');
    const member = await adult('q');
    const gym = await createGym(owner.token);
    await activate(owner, gym, member);
    const first = (await log(member, { gymId: gym.id, exercises: [bench(60)] })).json.newRecords[0] as Json;
    await api('POST', `/users/me/lifts/${first.liftId}/request-verification`, { token: member.token });
    await prisma.gym.update({ where: { id: gym.id }, data: { status: 'SUSPENDED' } });
    const next = await log(member, { gymId: gym.id, exercises: [bench(65)] });
    expect(next.status).toBe(201);
    expect((await api('POST', `/users/me/lifts/${next.json.newRecords[0].liftId}/request-verification`, { token: member.token })).json.code).toBe('GYM_SUSPENDED');
    expect((await api('POST', `/gyms/${gym.id}/lift-requests/${first.liftId}/review`, { token: owner.token, body: { approve: true } })).json.code).toBe('GYM_SUSPENDED');

    expect((await api('DELETE', '/users/me', { token: member.token, body: { confirm: 'DELETE' } })).status).toBe(204);
    expect([await prisma.lift.count({ where: { userId: member.id } }), await prisma.workoutLog.count({ where: { userId: member.id } })]).toEqual([0, 0]);
    expect((await board(owner, gym)).items).toEqual([]);
  });
});
