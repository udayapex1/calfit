import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/common/date-only.js';
import { istDateString } from '../src/common/profile/age.js';
import type { MediaService } from '../src/media/media.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { ALLOWED_TEST_DATABASES, E2E_ADMIN_API_KEY, E2E_CLOUDINARY_PORT, E2E_CLOUDINARY_SECRET } from './support/e2e-env.js';

// The database guard already ran (see test/support/e2e-setup.ts) before this file was loaded.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 });

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let app: INestApplication;
let prisma: PrismaService;
let baseUrl = '';
let media: MediaService;

// A stand-in for Cloudinary: checks signatures as it does, and remembers which photos exist.
let cloud: Server;
let cloudDown = false;
const stored = new Set<string>();
const signed = (params: Record<string, string>) =>
  createHash('sha1')
    .update(Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + E2E_CLOUDINARY_SECRET)
    .digest('hex');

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

  media = app.get((await import('../src/media/media.service.js')).MediaService);
  cloud = createServer((req, res) => {
    let body = '';
    req.on('data', (c: Buffer) => (body += c.toString()));
    req.on('end', () => {
      const { signature, api_key: _key, file: _file, ...params } = Object.fromEntries(new URLSearchParams(body));
      const answer = (status: number, json: Json) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
      if (cloudDown) return answer(500, {});
      if (signature !== signed(params)) return answer(401, { error: { message: 'Invalid Signature' } });
      const id = params.public_id!;
      if (req.url?.endsWith('/destroy')) return answer(200, { result: stored.delete(id) ? 'ok' : 'not found' });
      stored.add(id);
      return answer(200, { public_id: id, version: 1700000000, signature: signed({ public_id: id, version: '1700000000' }), width: 1200, height: 900 });
    });
  }).listen(E2E_CLOUDINARY_PORT, '127.0.0.1');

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
      await prisma.mediaUpload.deleteMany({ where: { userId: { in: ids } } });
      await prisma.comment.deleteMany({ where: { authorId: { in: ids } } });
      await prisma.report.deleteMany({ where: { reporterId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } }); // streaks, events and badges cascade
    }
  } finally {
    await app?.close();
    cloud?.close();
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
const feed = async (p: Person, query = '') => (await get(p, `/users/me/feed${query}`)).json.items as Json[];
const notices = (p: Person, type: string) => prisma.notification.count({ where: { userId: p.id, type: type as never } });
const makeFriends = async (a: Person, b: Person) => { await follow(a, b); await follow(b, a); };
const privately = (p: Person) => patch(p, '/users/me/profile', { privacy: 'PRIVATE' });

async function upload(p: Person, purpose: 'POST' | 'AVATAR' | 'GYM' | 'CHAT' | 'STORY' | 'STORY_VIDEO' | 'CHAT_VIDEO' = 'POST'): Promise<Json> {
  const permit = await post(p, '/users/me/uploads', { purpose });
  expect(permit.status).toBe(201);
  const res = await fetch(permit.json.uploadUrl, { method: 'POST', body: new URLSearchParams({ ...permit.json.fields, file: 'photo' }) });
  expect(res.status).toBe(200);
  const a = (await res.json()) as Json;
  return { publicId: a.public_id, version: a.version, signature: a.signature, width: a.width, height: a.height };
}
const settle = async () => { await media.onModuleDestroy(); await media.clean(); };

describe('written posts', () => {
  it('shares a photo with followers and the gym, once, and deletes it with the post', async () => {
    const [owner, a, b, c, d] = [await adult('wa'), await adult('wb'), await adult('wc'), await adult('wd'), await adult('we')];
    const gym = await createGym(owner.token);
    await activate(owner, gym, a);
    await activate(owner, gym, b);
    await follow(c, a);

    expect((await post(a, '/posts', {})).json.code).toBe('VALIDATION_FAILED');
    expect((await post(a, '/posts', { caption: '  \n ' })).status).toBe(400);
    expect((await post(a, '/posts', { caption: 'x'.repeat(501) })).status).toBe(400);

    const photo = await upload(a);
    const id = randomUUID();
    const made = await post(a, '/posts', { id, caption: ' Leg day\r\n\r\n\r\n\r\ndone ', photo });
    expect(made.status).toBe(201);
    expect(made.json).toMatchObject({ postId: id, kind: 'POST', caption: 'Leg day\n\ndone', isMine: true, commentsCount: 0, photo: { width: 1200, height: 900 } });
    expect(made.json.photo.url).toMatch(/^https:\/\/res\.cloudinary\.com\/e2e-cloud\/image\/upload\/.*\/v1700000000\/calfit\/posts\//);
    expect(made.json.photo.url).not.toContain(a.id);
    expect((await post(a, '/posts', { id, caption: 'again', photo })).json).toEqual(made.json); // sent twice
    expect((await post(b, '/posts', { id, caption: 'x' })).json.code).toBe('POST_ID_TAKEN');

    const sees = async (p: Person, query = '') => (await feed(p, query)).map((i) => i.postId);
    expect(await sees(c)).toEqual([id]);
    expect(await sees(b, '?scope=gym')).toEqual([id]);
    expect(await sees(b)).toEqual([]);
    expect((await get(d, `/posts/${id}`)).status).toBe(200); // a public profile
    await patch(a, '/users/me/sharing', { shareAchievements: false }); // not about what people write
    expect(await sees(c)).toEqual([id]);
    await privately(a);
    expect(await sees(b, '?scope=gym')).toEqual([]);
    expect((await get(d, `/posts/${id}`)).json.code).toBe('POST_NOT_FOUND');
    expect(await sees(c)).toEqual([id]);

    expect(stored.has(photo.publicId)).toBe(true);
    expect((await del(a, `/posts/${id}`)).status).toBe(204);
    await settle();
    expect(stored.has(photo.publicId)).toBe(false);
    expect((await get(a, `/posts/${id}`)).status).toBe(404);
  });

  it('accepts only a photo that this person uploaded for this purpose, and only once', async () => {
    const [a, b] = [await adult('va'), await adult('vb')];
    const photo = await upload(a);
    const refused = async (p: Person, x: Json) => expect((await post(p, '/posts', { photo: x })).json.code).toBe('PHOTO_NOT_USABLE');
    await refused(a, { ...photo, version: photo.version + 1 });
    await refused(a, { ...photo, publicId: 'calfit/posts/other' });
    await refused(b, photo);
    await refused(a, await upload(a, 'AVATAR'));
    expect(await prisma.post.count({ where: { authorId: { in: [a.id, b.id] } } })).toBe(0); // nothing half-made
    expect((await post(a, '/posts', { photo })).status).toBe(201);
    await refused(a, photo);

    // A photo that was never posted goes after a day, one in use stays.
    const unused = await upload(a);
    await media.clean();
    expect(stored.has(unused.publicId)).toBe(true);
    await prisma.mediaUpload.updateMany({ where: { userId: a.id, usedAt: null }, data: { deleteAt: new Date(Date.now() - 1000) } });
    cloudDown = true;
    await media.clean();
    cloudDown = false;
    expect(stored.has(unused.publicId)).toBe(true); // Cloudinary was down: tried again
    await settle();
    expect(stored.has(unused.publicId)).toBe(false);
    expect(stored.has(photo.publicId)).toBe(true);
  });

  it('sets, replaces and removes the profile photo', async () => {
    const [a, b] = [await adult('na'), await adult('nb')];
    const one = await upload(a, 'AVATAR');
    const set = await put(a, '/users/me/photo', one);
    expect(set.json.avatarUrl).toContain(one.publicId);
    expect((await get(a, '/auth/me')).json.avatarUrl).toBe(set.json.avatarUrl);
    expect((await get(b, `/people/${a.id}`)).json.avatarUrl).toBe(set.json.avatarUrl);
    expect((await put(a, '/users/me/photo', await upload(a))).json.code).toBe('PHOTO_NOT_USABLE'); // signed for a post
    const two = await upload(a, 'AVATAR');
    await put(a, '/users/me/photo', two);
    await settle();
    expect([stored.has(one.publicId), stored.has(two.publicId)]).toEqual([false, true]);
    expect((await del(a, '/users/me/photo')).json).toEqual({ avatarUrl: null });
    await settle();
    expect(stored.has(two.publicId)).toBe(false);
  });
});

describe('gym photos', () => {
  it('lets owners add up to 8, shows them to members and before joining, and deletes removed ones', async () => {
    const [owner, member, stranger] = [await adult('ga'), await adult('gb'), await adult('gc')];
    const gym = await createGym(owner.token, 'Photo Gym');
    expect(gym.photos).toEqual([]);
    await activate(owner, gym, member);

    const first = await upload(owner, 'GYM');
    const added = await post(owner, `/gyms/${gym.id}/photos`, first);
    expect(added.status).toBe(201);
    expect(added.json.items).toHaveLength(1);
    expect(added.json.items[0]).toMatchObject({ width: 1200, height: 900 });
    expect(added.json.items[0].url).toMatch(/\/calfit\/gyms\//);
    expect((await post(owner, `/gyms/${gym.id}/photos`, first)).json.code).toBe('PHOTO_NOT_USABLE'); // once only
    expect((await post(owner, `/gyms/${gym.id}/photos`, await upload(owner, 'POST'))).json.code).toBe('PHOTO_NOT_USABLE'); // wrong purpose
    expect((await post(member, `/gyms/${gym.id}/photos`, await upload(member, 'GYM'))).json.code).toBe('GYM_FORBIDDEN');

    expect((await get(member, `/gyms/${gym.id}`)).json.photos).toEqual(added.json.items);
    expect((await get(stranger, `/gyms/preview?code=${gym.code}`)).json.photos).toEqual(added.json.items);

    for (let i = 1; i < 8; i += 1) expect((await post(owner, `/gyms/${gym.id}/photos`, await upload(owner, 'GYM'))).status).toBe(201);
    expect((await post(owner, `/gyms/${gym.id}/photos`, await upload(owner, 'GYM'))).json.code).toBe('TOO_MANY_GYM_PHOTOS');

    const photoId = added.json.items[0].photoId as string;
    expect((await del(member, `/gyms/${gym.id}/photos/${photoId}`)).json.code).toBe('GYM_FORBIDDEN');
    const left = await del(owner, `/gyms/${gym.id}/photos/${photoId}`);
    expect(left.status).toBe(200);
    expect(left.json.items).toHaveLength(7);
    expect((await del(owner, `/gyms/${gym.id}/photos/${photoId}`)).json.code).toBe('GYM_PHOTO_NOT_FOUND');
    await settle();
    expect(stored.has(first.publicId)).toBe(false);
  });
});

describe('comments', () => {
  it('are read in order, tell the author, and can be deleted by either side', async () => {
    const [a, b, c] = [await adult('ma'), await adult('mb'), await adult('mc')];
    const id = (await post(a, '/posts', { caption: 'New gym shoes' })).json.postId as string;
    const say = (p: Person, body: string) => post(p, `/posts/${id}/comments`, { body });
    expect((await say(b, '   ')).status).toBe(400);
    expect((await say(b, 'x'.repeat(301))).status).toBe(400);
    const first = await say(b, 'Nice!');
    expect(first.json).toMatchObject({ body: 'Nice!', isMine: true, canDelete: true, author: { username: uname('mb') } });
    await say(c, 'Which brand?');
    await say(a, 'Local ones');
    expect(await notices(a, 'COMMENT')).toBe(2); // not about one's own
    const list = async (p: Person, q = '') => (await get(p, `/posts/${id}/comments${q}`)).json;
    expect((await list(c)).items.map((i: Json) => [i.body, i.canDelete])).toEqual([['Nice!', false], ['Which brand?', true], ['Local ones', false]]);
    const one = await list(a, '?limit=2');
    expect((await list(a, `?limit=2&cursor=${one.nextCursor}`)).items.map((i: Json) => i.body)).toEqual(['Local ones']);
    expect((await get(b, `/posts/${id}`)).json.commentsCount).toBe(3);

    expect((await del(c, `/comments/${first.json.commentId}`)).json.code).toBe('COMMENT_NOT_FOUND');
    expect((await del(a, `/comments/${first.json.commentId}`)).status).toBe(204); // on my post
    expect(await notices(a, 'COMMENT')).toBe(1);
    expect((await get(b, `/posts/${id}`)).json.commentsCount).toBe(2);

    await put(b, `/people/${c.id}/block`);
    expect((await list(b)).items.map((i: Json) => i.body)).toEqual(['Local ones']);
    expect((await get(b, `/posts/${id}`)).json.commentsCount).toBe(1);
    await privately(a);
    expect((await say(b, 'Still here?')).json.code).toBe('POST_NOT_FOUND');
  });

  it('can be reported and removed by the admin, as can a photo', async () => {
    const [a, b] = [await adult('qa'), await adult('qb')];
    const photo = await upload(a);
    const id = (await post(a, '/posts', { caption: 'Hello', photo })).json.postId as string;
    const comment = (await post(b, `/posts/${id}/comments`, { body: 'Rude words' })).json.commentId as string;
    expect((await post(b, `/comments/${comment}/report`, { reason: 'HARASSMENT' })).status).toBe(404); // one's own
    expect((await post(a, `/comments/${comment}/report`, { reason: 'HARASSMENT' })).json).toEqual({ received: true });
    await post(b, `/posts/${id}/report`, { reason: 'INAPPROPRIATE' });
    const open = ((await api('GET', '/internal/admin/reports?limit=100', { admin: true })).json.items as Json[]).filter((r) => [id, comment].includes(r.targetId));
    expect(open.map((r) => [r.targetType, r.target.body ?? r.target.media.length])).toEqual([['COMMENT', 'Rude words'], ['POST', 1]]);
    const answer = (r: Json, action: string) => api('PATCH', `/internal/admin/reports/${r.id}`, { admin: true, body: { action } });
    expect((await answer(open[0]!, 'REMOVE_POST')).json.code).toBe('REPORT_ACTION_DOES_NOT_FIT');
    expect((await answer(open[0]!, 'REMOVE_COMMENT')).status).toBe(200);
    expect((await get(a, `/posts/${id}/comments`)).json.items).toEqual([]);
    expect((await answer(open[1]!, 'REMOVE_POST')).status).toBe(200);
    await settle();
    expect(stored.has(photo.publicId)).toBe(false);
    expect((await get(a, `/posts/${id}`)).status).toBe(404);
  });

  it('go with the account, and so do its photos', async () => {
    const [a, b] = [await adult('ta'), await adult('tb')];
    const [photo, face] = [await upload(a), await upload(a, 'AVATAR')];
    await post(a, '/posts', { photo });
    await put(a, '/users/me/photo', face);
    const id = (await post(b, '/posts', { caption: 'Mine' })).json.postId as string;
    await post(a, `/posts/${id}/comments`, { body: 'My words' });
    expect((await api('DELETE', '/users/me', { token: a.token, body: { confirm: 'DELETE' } })).status).toBe(204);
    expect(await notices(b, 'COMMENT')).toBe(0);
    expect((await get(b, `/posts/${id}/comments`)).json.items).toEqual([]);
    await settle();
    expect([stored.has(photo.publicId), stored.has(face.publicId)]).toEqual([false, false]);
    expect(await prisma.mediaUpload.count({ where: { userId: a.id } })).toBe(0);
  });
});

describe('chat photos', () => {
  it('lets the other person open a one-time photo once, then it is gone for both', async () => {
    const a = await adult('cpa');
    const b = await adult('cpb');
    await makeFriends(a, b);
    const chatId = (await post(a, '/users/me/chats/direct', { userId: b.id })).json.chatId as string;

    const photo = await upload(a, 'CHAT');
    expect((await post(a, `/users/me/chats/${chatId}/messages`, { photo: { ...photo, publicId: 'x/not-mine' } })).status).toBe(409);
    const sent = await post(a, `/users/me/chats/${chatId}/messages`, { photo });
    expect(sent.status).toBe(201);
    expect(sent.json.photo).toMatchObject({ viewOnce: true, gone: false, opened: false });
    expect(sent.json.photo.url).toEqual(expect.any(String));
    const id = sent.json.messageId as string;

    // The other person sees that a photo is there, without its link.
    const seen = (await get(b, `/users/me/chats/${chatId}/messages`)).json.items as Json[];
    expect(seen.at(-1)!.photo).toMatchObject({ url: null, viewOnce: true, gone: false, opened: false });

    // Two opens at once: only one gets the photo.
    const opens = await Promise.all([post(b, `/users/me/chats/${chatId}/messages/${id}/view`), post(b, `/users/me/chats/${chatId}/messages/${id}/view`)]);
    expect(opens.map((r) => r.status).sort((x, y) => x - y)).toEqual([200, 410]);
    expect(opens.find((r) => r.status === 200)!.json.url).toEqual(expect.any(String));
    expect(opens.find((r) => r.status === 410)!.json.code).toBe('PHOTO_GONE');

    expect(((await get(b, `/users/me/chats/${chatId}/messages`)).json.items as Json[]).at(-1)!.photo).toMatchObject({ gone: true, opened: true });
    expect(((await get(a, `/users/me/chats/${chatId}/messages`)).json.items as Json[]).at(-1)!.photo).toMatchObject({ gone: false, opened: true });

    // Minutes later the file is deleted and the photo is gone for its sender too.
    await prisma.message.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await prisma.mediaUpload.updateMany({ where: { publicId: photo.publicId }, data: { deleteAt: new Date(Date.now() - 1000) } });
    await settle();
    expect(stored.has(photo.publicId)).toBe(false);
    expect(((await get(a, `/users/me/chats/${chatId}/messages`)).json.items as Json[]).at(-1)!.photo).toMatchObject({ url: null, gone: true });
    expect((await post(a, `/users/me/chats/${chatId}/messages/${id}/view`)).status).toBe(410);
  });

  it('keeps a Homies photo open to everyone for 24 hours', async () => {
    const a = await adult('cph');
    const b = await adult('cpi');
    await makeFriends(a, b);
    expect((await post(a, '/users/me/circle/invites', { userId: b.id })).status).toBe(201);
    const invite = await prisma.circleMember.findFirstOrThrow({ where: { ownerId: a.id, memberId: b.id } });
    expect((await post(b, `/users/me/circle/invites/${invite.id}`, { accept: true })).status).toBe(200);
    const chat = ((await get(a, '/users/me/chats')).json.items as Json[]).find((c) => c.kind === 'HOMIES')!;

    const photo = await upload(a, 'CHAT');
    const sent = await post(a, `/users/me/chats/${chat.chatId}/messages`, { photo });
    expect(sent.json.photo).toMatchObject({ viewOnce: false });
    const left = new Date(sent.json.photo.expiresAt).getTime() - Date.now();
    expect(left).toBeGreaterThan(23 * 3600_000);
    expect(((await get(b, `/users/me/chats/${chat.chatId}/messages`)).json.items as Json[]).at(-1)!.photo.url).toEqual(expect.any(String));
    for (let i = 0; i < 2; i += 1) expect((await post(b, `/users/me/chats/${chat.chatId}/messages/${sent.json.messageId}/view`)).status).toBe(200);

    const row = await prisma.mediaUpload.findUniqueOrThrow({ where: { publicId: photo.publicId } });
    expect(Math.abs(row.deleteAt!.getTime() - new Date(sent.json.photo.expiresAt).getTime())).toBeLessThan(1000);
  });
});

describe('stories', () => {
  it('shows a story to followers for 24 hours, counts who watched, and takes replies as messages', async () => {
    const a = await adult('sta');
    const b = await adult('stb');
    const c = await adult('stc');
    await makeFriends(a, b);
    await follow(c, a); // a follower who is not a friend

    const photo = await upload(a, 'STORY');
    expect((await post(a, '/users/me/stories', {})).status).toBe(400);
    const added = await post(a, '/users/me/stories', { photo, caption: 'Leg day' });
    expect(added.status).toBe(201);
    expect(added.json).toMatchObject({ kind: 'PHOTO', caption: 'Leg day', isMine: true, seen: true, viewCount: 0 });
    const left = new Date(added.json.expiresAt).getTime() - Date.now();
    expect(left).toBeGreaterThan(23.9 * 3600_000);
    const storyId = added.json.storyId as string;

    expect((await get(a, '/users/me/stories')).json.items).toMatchObject([{ isMe: true, count: 1 }]);
    expect((await get(b, '/users/me/stories')).json.items).toMatchObject([{ person: { userId: a.id }, unseen: true, count: 1 }]);
    expect((await get(c, '/users/me/stories')).json.items).toMatchObject([{ person: { userId: a.id }, unseen: true }]);

    // Someone who does not follow sees nothing.
    const d = await adult('std');
    expect((await get(d, '/users/me/stories')).json.items).toEqual([]);
    expect((await get(d, `/people/${a.id}/stories`)).status).toBe(404);
    expect((await post(d, `/stories/${storyId}/view`)).status).toBe(404);

    const list = await get(b, `/people/${a.id}/stories`);
    expect(list.json.items).toMatchObject([{ storyId, seen: false, viewCount: null }]);
    expect((await post(b, `/stories/${storyId}/view`)).status).toBe(204);
    expect((await post(b, `/stories/${storyId}/view`)).status).toBe(204);
    expect((await get(b, '/users/me/stories')).json.items).toMatchObject([{ unseen: false }]);
    expect((await get(a, `/people/${a.id}/stories`)).json.items).toMatchObject([{ viewCount: 1 }]);
    expect((await get(a, `/stories/${storyId}/viewers`)).json.items).toMatchObject([{ person: { userId: b.id } }]);
    expect((await get(b, `/stories/${storyId}/viewers`)).status).toBe(404);

    // A friend's reply arrives as a message; a follower who is not a friend cannot message.
    const reply = await post(b, `/stories/${storyId}/reply`, { text: 'Beast mode' });
    expect(reply.status).toBe(200);
    const lines = (await get(a, `/users/me/chats/${reply.json.chatId}/messages`)).json.items as Json[];
    expect(lines.at(-1)).toMatchObject({ kind: 'TEXT', body: 'Replied to your story: Beast mode' });
    expect((await post(c, `/stories/${storyId}/reply`, { text: 'Hi' })).json.code).toBe('CANNOT_MESSAGE');

    // A block hides it both ways.
    expect((await put(a, `/people/${c.id}/block`)).status).toBeLessThan(300);
    expect((await get(c, '/users/me/stories')).json.items).toEqual([]);

    // Deleting it takes the file away.
    expect((await del(b, `/stories/${storyId}`)).status).toBe(404);
    expect((await del(a, `/stories/${storyId}`)).status).toBe(204);
    await settle();
    expect(stored.has(photo.publicId)).toBe(false);
    expect((await get(b, '/users/me/stories')).json.items).toEqual([]);
  });

  it('takes a short video, shows it to the circle, and lets it go after 24 hours', async () => {
    const a = await adult('sva');
    const b = await adult('svb');
    await makeFriends(a, b);
    expect((await post(a, '/users/me/circle/invites', { userId: b.id })).status).toBe(201);
    const invite = await prisma.circleMember.findFirstOrThrow({ where: { ownerId: a.id, memberId: b.id } });
    expect((await post(b, `/users/me/circle/invites/${invite.id}`, { accept: true })).status).toBe(200);
    // b stops following: the circle still shows the story.
    expect((await del(b, `/people/${a.id}/follow`)).status).toBeLessThan(300);

    const video = await upload(a, 'STORY_VIDEO');
    expect((await post(a, '/users/me/stories', { photo: video })).status).toBe(409); // a video upload is not a photo
    const added = await post(a, '/users/me/stories', { video });
    expect(added.status).toBe(201);
    expect(added.json.kind).toBe('VIDEO');
    expect(added.json.url).toMatch(/\/video\/upload\/c_limit,w_720,du_15,q_auto\/v\d+\/calfit\/stories\/.+\.mp4$/);
    expect((await get(b, '/users/me/stories')).json.items).toMatchObject([{ person: { userId: a.id }, unseen: true }]);

    // A video goes to the Homies chat, never to one person.
    const homies = ((await get(a, '/users/me/chats')).json.items as Json[]).find((x) => x.kind === 'HOMIES')!;
    const direct = (await post(a, '/users/me/chats/direct', { userId: b.id })).json.chatId as string;
    const clip = await upload(a, 'CHAT_VIDEO');
    expect((await post(a, `/users/me/chats/${direct}/messages`, { video: clip })).json.code).toBe('VIDEO_HOMIES_ONLY');
    const sent = await post(a, `/users/me/chats/${homies.chatId}/messages`, { video: clip });
    expect(sent.status).toBe(201);
    expect(sent.json).toMatchObject({ kind: 'VIDEO', photo: { viewOnce: false } });
    expect(sent.json.photo.url).toMatch(/\.mp4$/);
    expect((await post(b, `/users/me/chats/${homies.chatId}/messages/${sent.json.messageId}/view`)).status).toBe(200);

    // After 24 hours the story is gone and its file is deleted.
    await prisma.story.updateMany({ where: { userId: a.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await prisma.mediaUpload.updateMany({ where: { publicId: video.publicId }, data: { deleteAt: new Date(Date.now() - 1000) } });
    await settle();
    expect(stored.has(video.publicId)).toBe(false);
    expect((await get(b, '/users/me/stories')).json.items).toEqual([]);
    expect((await get(a, '/users/me/stories')).json.items).toEqual([]);
  });
});
