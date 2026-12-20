import { randomBytes, randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { fromDateOnly, istDateString } from '../src/common/profile/age.js';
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

async function createGym(token: string, name = 'Streak Gym'): Promise<Json> {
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

async function streak(userId: string, current: number, last: string, rest: string | null = null) {
  const data = { currentStreak: current, longestStreak: current, totalCheckIns: current, lastCheckInDate: fromDateOnly(last), streakStartDate: fromDateOnly(addDays(last, 1 - current)), lastRestDayUsedOn: rest ? fromDateOnly(rest) : null };
  await prisma.streak.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

const remove = (person: Person, body: unknown) => api('DELETE', '/users/me', { token: person.token, body });

describe('deleting an account', () => {
  it('needs a session and the typed confirmation', async () => {
    const person = await adult('c');
    expect((await api('DELETE', '/users/me', { body: { confirm: 'DELETE' } })).json.code).toBe('TOKEN_MISSING');
    for (const body of [{}, { confirm: 'delete' }, { confirm: 'DELETE', userId: person.id }]) {
      const res = await remove(person, body);
      expect([res.status, res.json.code]).toEqual([400, 'VALIDATION_FAILED']);
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: person.id } })).status).toBe('ACTIVE');
  });

  it('removes the person, keeps the books of the gym, and lets them start again', async () => {
    const owner = await adult('o');
    const member = await adult('m');
    const other = await adult('x');
    const gym = await createGym(owner.token);
    const memberId = await activate(owner, gym, member);
    const otherId = await activate(owner, gym, other);
    await prisma.gymMember.update({ where: { id: memberId }, data: { invitedName: 'Known As', invitedPhone: member.phone, whatsappConsent: true } });
    const on = fromDateOnly(day(-1));
    const fee = await prisma.memberFee.create({
      data: { gymId: gym.id, gymMemberId: memberId, periodStart: on, periodEnd: on, dueDate: on, amount: 500, amountPaid: 500, status: 'PAID' },
    });
    await prisma.feePayment.create({
      data: { gymId: gym.id, memberFeeId: fee.id, gymMemberId: memberId, amount: 500, method: 'CASH', receiptNo: `R-${tag}`, recordedById: owner.id },
    });
    await prisma.checkIn.create({ data: { userId: member.id, gymId: gym.id, checkInDate: on, checkedInAt: new Date(), source: 'MANUAL' } });
    await streak(member.id, 5, day(-1));
    await streak(other.id, 5, day(-1));
    const push = `ExponentPushToken[${tag}-delete]`;
    expect((await api('POST', '/users/me/device-tokens', { token: member.token, body: { token: push, platform: 'android' } })).status).toBe(201);
    expect((await api('PATCH', '/users/me/profile', { token: member.token, body: { username: uname('m2') } })).status).toBe(200);

    const both = await Promise.all([remove(member, { confirm: 'DELETE' }), remove(member, { confirm: 'DELETE' })]);
    expect(both.map((r) => r.status).filter((s) => s !== 204 && s !== 401)).toEqual([]);
    expect(both.some((r) => r.status === 204)).toBe(true);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: member.id } });
    expect(row).toMatchObject({
      status: 'DELETED', name: 'Deleted account', googleSub: null, email: null, phone: null, phoneVerifiedAt: null,
      username: null, dateOfBirth: null, bio: null, profileCompletedAt: null,
    });
    const own = { where: { userId: member.id } };
    expect(await Promise.all([
      prisma.session.count(own), prisma.deviceToken.count(own), prisma.notification.count(own), prisma.streak.count(own),
      prisma.streakEvent.count(own), prisma.userBadge.count(own), prisma.otpRequest.count({ where: { phone: member.phone } }),
    ])).toEqual([0, 0, 0, 0, 0, 0, 0]);
    const membership = await prisma.gymMember.findUniqueOrThrow({ where: { id: memberId } });
    expect(membership).toMatchObject({ status: 'REMOVED', invitedName: null, invitedPhone: null, whatsappConsent: false });
    expect(await prisma.consentRecord.count({ where: { userId: member.id, OR: [{ revokedAt: null }, { ip: { not: null } }] } })).toBe(0);
    expect(await prisma.dataDeletionRequest.findMany({ ...own, select: { status: true } })).toEqual([{ status: 'COMPLETED' }]);

    // Nothing that names the person is left in any record about them.
    const traces = JSON.stringify(await Promise.all([
      prisma.user.findMany({ where: { id: member.id } }), prisma.gymMember.findMany({ where: { userId: member.id } }),
      prisma.auditLog.findMany({ where: { OR: [{ actorId: member.id }, { entityId: member.id }] } }),
      prisma.notification.findMany({ where: { gymId: gym.id } }), prisma.whatsAppMessageLog.findMany({ where: { gymId: gym.id } }),
    ]));
    for (const secret of [member.phone, member.phone.slice(1), uname('m'), 'User m', 'Known As']) expect(traces).not.toContain(secret);

    // The gym still has its books, and everyone else is untouched.
    const kept = await api('GET', `/gyms/${gym.id}/fees/${fee.id}`, { token: owner.token });
    expect([kept.status, kept.json.member?.name, kept.json.amountPaid]).toEqual([200, 'Deleted account', 500]);
    expect(await prisma.checkIn.count({ where: { userId: member.id } })).toBe(1);
    const members = await api('GET', `/gyms/${gym.id}/members`, { token: owner.token });
    expect((members.json.items as Json[]).map((m) => m.memberId)).toEqual([otherId]);
    expect((await api('GET', '/users/me/streak', { token: other.token })).json.currentStreak).toBe(5);

    // The old sign-in is dead; the same Google account starts with a new, empty one.
    expect((await api('GET', '/auth/me', { token: member.token })).status).toBe(401);
    const again = await api('POST', '/auth/google', { body: { idToken: `fake-google:${member.phone.slice(1)}`, acceptedTerms: true } });
    expect(again.json).toMatchObject({ isNewUser: true, user: { name: null, profileCompleted: false } });
    people.push(again.json.user.id as string);
    expect(again.json.user.id).not.toBe(member.id);
  });

  it('asks before closing a gym, then closes it without erasing it', async () => {
    const owner = await adult('p');
    const member = await adult('q');
    const gym = await createGym(owner.token, 'Closing Gym');
    const memberId = await activate(owner, gym, member);

    const asked = await remove(owner, { confirm: 'DELETE' });
    expect([asked.status, asked.json.code]).toEqual([409, 'GYMS_WILL_CLOSE']);
    expect(asked.json.message).toContain('Closing Gym');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).status).toBe('ACTIVE'); // nothing half done
    expect((await api('GET', '/auth/me', { token: owner.token })).status).toBe(200);

    expect((await remove(owner, { confirm: 'DELETE', closeGyms: true })).status).toBe(204);
    expect((await prisma.gym.findUniqueOrThrow({ where: { id: gym.id } })).status).toBe('SUSPENDED');
    expect((await prisma.gymMember.findUniqueOrThrow({ where: { id: memberId } })).status).toBe('ACTIVE');
    expect((await api('GET', `/gyms/${gym.id}`, { token: member.token })).status).toBe(200);
  });

  it('leaves a gym open while another owner is active', async () => {
    const first = await adult('r');
    const second = await adult('s');
    const gym = await createGym(first.token, 'Shared Gym');
    await prisma.gymMember.create({ data: { gymId: gym.id, userId: second.id, role: 'OWNER', status: 'ACTIVE' } });
    expect((await remove(first, { confirm: 'DELETE' })).status).toBe(204);
    expect((await prisma.gym.findUniqueOrThrow({ where: { id: gym.id } })).status).toBe('ACTIVE');
  });
});

describe('"your streak ends today" reminders', () => {
  // 19:00 IST today, whatever the time is now.
  const evening = new Date(`${today}T13:30:00.000Z`);

  it('reaches only people whose streak really ends, once a day', async () => {
    const owner = await adult('a');
    const gym = await createGym(owner.token, 'Reminder Gym');
    const who: Record<string, Person> = {};
    for (const label of ['ends', 'rest', 'done', 'broken', 'short', 'shut', 'left', 'late']) {
      who[label] = await adult(label);
      const id = await activate(owner, gym, who[label]);
      if (label === 'left') await prisma.gymMember.update({ where: { id }, data: { status: 'REMOVED' } });
    }
    const used = day(-4); // a rest day inside the 7-day window: none is free
    await streak(who.ends!.id, 12, day(-1), used);
    await streak(who.rest!.id, 12, day(-1)); // a free rest day covers today
    await streak(who.done!.id, 12, today, used);
    await streak(who.broken!.id, 12, day(-3), used);
    await streak(who.short!.id, 2, day(-1), used);
    await streak(who.left!.id, 12, day(-1), used);
    await streak(who.late!.id, 9, day(-2)); // yesterday takes the free rest day, so today cannot be missed too
    // This person trains only at a gym that is closed today.
    const closed = await createGym(who.ends!.token, 'Closed Gym');
    await prisma.gymMember.updateMany({ where: { gymId: gym.id, userId: who.shut!.id }, data: { status: 'REMOVED' } });
    await prisma.gymMember.create({ data: { gymId: closed.id, userId: who.shut!.id, role: 'MEMBER', status: 'ACTIVE', joinedAt: new Date(`${day(-60)}T00:00:00.000Z`) } });
    await prisma.gymHoliday.create({ data: { gymId: closed.id, date: fromDateOnly(today) } });
    await streak(who.shut!.id, 12, day(-1), used);

    const { StreakReminderService } = await import('../src/check-ins/streak-reminder.service.js');
    const { StreakConfigService } = await import('../src/check-ins/streak-config.js');
    const pushed: Json[] = [];
    const service = (enabled: boolean) => new StreakReminderService(
      prisma, { get: () => enabled } as never, app.get(StreakConfigService), { push: (items: Json[]) => void pushed.push(...items) } as never,
    );
    expect(await app.get(StreakReminderService).tick(evening)).toEqual({ status: 'DISABLED' }); // off in tests
    expect(await service(true).tick(new Date(`${today}T11:30:00.000Z`))).toEqual({ status: 'OUTSIDE_WINDOW' }); // 17:00 IST

    // Two instances at once: the lease lets one of them send.
    const ticks = await Promise.all([service(true).tick(evening), service(true).tick(evening)]);
    expect(ticks.some((t) => t.status === 'DONE')).toBe(true);
    expect(await service(true).tick(evening)).toEqual({ status: 'DONE', notified: 0 });

    const ids = Object.values(who).map((p) => p.id);
    const rows = await prisma.notification.findMany({ where: { userId: { in: ids }, type: 'STREAK_REMINDER' } });
    expect(rows.map((r) => r.userId).sort()).toEqual([who.ends!.id, who.late!.id].sort());
    expect(rows.find((r) => r.userId === who.ends!.id)).toMatchObject({ title: 'Your 12-day streak ends today', gymId: gym.id, data: { gymId: gym.id } });
    expect(pushed.filter((p) => ids.includes(p.userId)).length).toBe(2);
    const inbox = await api('GET', '/users/me/notifications', { token: who.ends!.token });
    expect((inbox.json.items as Json[]).map((n) => n.type)).toContain('STREAK_REMINDER');
  });
});
