import { HttpException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import type { GoogleIdentity } from './google-token-verifier.js';
import { hashRefreshToken } from './token.crypto.js';

const PHONE = '+919876543210';
const SUB = '109876543210987654321';
const TOKEN = 'google-id-token';
const SECRET = 's'.repeat(32);
const client = { ip: '1.2.3.4', userAgent: 'TestAgent/1.0' };
const IDENTITY: GoogleIdentity = { sub: SUB, email: 'asha@example.com', name: 'Asha', picture: null };

interface UserRow {
  id: string;
  googleSub: string | null;
  email: string | null;
  phone: string | null;
  phoneVerifiedAt: Date | null;
  status: string;
  username: string | null;
  name: string | null;
  avatarUrl: string | null;
  profileCompletedAt: Date | null;
}

const uniqueViolation = () =>
  Object.assign(new Error('Unique constraint failed'), { name: 'PrismaClientKnownRequestError', code: 'P2002' });

function setup(existing?: Partial<UserRow>, verify?: () => Promise<GoogleIdentity | null>) {
  const users: UserRow[] = existing
    ? [
        {
          id: 'user0',
          googleSub: SUB,
          email: 'asha@example.com',
          phone: PHONE,
          phoneVerifiedAt: new Date('2026-01-01T00:00:00Z'),
          status: 'ACTIVE',
          username: null,
          name: null,
          avatarUrl: null,
          profileCompletedAt: null,
          ...existing,
        },
      ]
    : [];
  const consents: Array<Record<string, unknown>> = [];
  const sessions: Array<Record<string, unknown>> = [];

  const db = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { googleSub: string } }) =>
        users.find((u) => u.googleSub === where.googleSub) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: { googleSub: string; email: string | null } }) => {
        const row: UserRow = {
          id: `user${users.length + 1}`,
          phone: null,
          phoneVerifiedAt: null,
          status: 'ACTIVE',
          username: null,
          name: null,
          avatarUrl: null,
          profileCompletedAt: null,
          ...data,
        };
        users.push(row);
        return row;
      }),
      update: async ({ where, data }: { where: { id: string }; data: Partial<UserRow> }) => {
        const row = users.find((u) => u.id === where.id) as UserRow;
        Object.assign(row, data);
        return row;
      },
    },
    consentRecord: {
      findMany: async ({ where }: { where: { userId: string; version: string } }) =>
        consents.filter((c) => c.userId === where.userId && c.version === where.version && !c.revokedAt),
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        consents.push(...data);
        return { count: data.length };
      },
    },
    session: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `sess${sessions.length + 1}`, ...data };
        sessions.push(row);
        return row;
      },
    },
  };
  const prisma = { ...db, $transaction: async (fn: (tx: typeof db) => Promise<unknown>) => fn(db) };

  const google = { verify: vi.fn(verify ?? (async () => IDENTITY)) };
  const values: Record<string, unknown> = { JWT_ACCESS_TTL_SECONDS: 900, REFRESH_TTL_DAYS: 30 };
  const config = { get: (key: string) => values[key] };
  const jwt = new JwtService({ secret: SECRET, signOptions: { algorithm: 'HS256' } });
  const links = {
    linkByPhone: vi.fn(async (_userId: string, _phone: string, _ip?: string) => ({
      linked: [],
      conflicts: [],
    })),
  };
  const service = new AuthService(prisma as never, config as never, google as never, jwt, links as never);
  return { service, db, users, consents, sessions, google, jwt, links };
}

const codeOf = (e: unknown): string | undefined =>
  ((e as HttpException).getResponse() as { code?: string }).code;

const signIn = (service: AuthService, extra: Record<string, unknown> = {}) =>
  service.signInWithGoogle({ idToken: TOKEN, acceptedTerms: true, ...extra }, client);

describe('AuthService.signInWithGoogle', () => {
  it('creates a new user without a phone, with consent records and a session, and issues tokens', async () => {
    const { service, users, consents, sessions, google, jwt } = setup();
    const result = await signIn(service);

    expect(google.verify).toHaveBeenCalledWith(TOKEN);
    expect(result.isNewUser).toBe(true);
    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(900);
    expect(result.user.phoneVerified).toBe(false);
    expect(result.user.profileCompleted).toBe(false);

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ googleSub: SUB, email: 'asha@example.com', phone: null, phoneVerifiedAt: null });
    expect(consents.map((c) => c.type)).toEqual(['TERMS', 'PRIVACY']);
    expect(consents.every((c) => c.version === '2026-11-04' && c.grantedAt instanceof Date)).toBe(true);

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.refreshTokenHash).toBe(hashRefreshToken(result.refreshToken));
    expect(sessions[0]?.refreshTokenHash).not.toBe(result.refreshToken);
    expect(sessions[0]?.ip).toBe('1.2.3.4');

    const payload = await jwt.verifyAsync<{ sub: string; sid: string; iat: number; exp: number }>(result.accessToken);
    expect(payload.sub).toBe(users[0]?.id);
    expect(payload.sid).toBe('sess1');
    expect(payload.exp - payload.iat).toBe(900);
  });

  it('finds the account by Google sub only', async () => {
    const { service, db } = setup({});
    const result = await signIn(service);
    expect(result.isNewUser).toBe(false);
    expect(result.user.phoneVerified).toBe(true);
    expect(db.user.findUnique).toHaveBeenCalledWith({ where: { googleSub: SUB } });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('keeps the contact email current, and never stores a missing (unverified) one', async () => {
    const changed = setup({}, async () => ({ ...IDENTITY, email: 'new@example.com' }));
    await signIn(changed.service);
    expect(changed.users[0]?.email).toBe('new@example.com');

    const missing = setup({}, async () => ({ ...IDENTITY, email: null }));
    await signIn(missing.service);
    expect(missing.users[0]?.email).toBe('asha@example.com');
  });

  it('refuses an invalid Google token with 401 and writes nothing', async () => {
    const { service, users, sessions } = setup(undefined, async () => null);
    const error = await signIn(service).catch((e: unknown) => e);
    expect((error as HttpException).getStatus()).toBe(401);
    expect(codeOf(error)).toBe('GOOGLE_TOKEN_INVALID');
    expect(users).toHaveLength(0);
    expect(sessions).toHaveLength(0);
  });

  it('answers 503 when Google cannot be reached', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service } = setup(undefined, async () => {
      throw new Error('getaddrinfo ENOTFOUND www.googleapis.com');
    });
    const error = await signIn(service).catch((e: unknown) => e);
    expect((error as HttpException).getStatus()).toBe(503);
    expect(codeOf(error)).toBe('GOOGLE_UNAVAILABLE');
    logged.mockRestore();
  });

  it('retries once when a parallel first sign-in created the same user', async () => {
    const { service, db, users, sessions } = setup();
    db.user.create.mockImplementationOnce(async () => {
      // The other request won: its row now exists, and this insert hits the unique index.
      users.push({
        id: 'other', googleSub: SUB, email: null, phone: null, phoneVerifiedAt: null, status: 'ACTIVE',
        username: null, name: null, avatarUrl: null, profileCompletedAt: null,
      });
      throw uniqueViolation();
    });
    const result = await signIn(service);
    expect(result.user.id).toBe('other');
    expect(result.isNewUser).toBe(false);
    expect(sessions).toHaveLength(1);
  });

  it('does not link memberships for an account without a verified phone', async () => {
    const { service, links } = setup();
    await signIn(service);
    expect(links.linkByPhone).not.toHaveBeenCalled();
  });

  it('links memberships for a verified phone, because invitations can arrive after sign-up', async () => {
    const { service, links } = setup({});
    await signIn(service);
    expect(links.linkByPhone).toHaveBeenCalledWith('user0', PHONE, '1.2.3.4');
  });

  it('still signs the user in when linking fails, and logs only the masked phone', async () => {
    const { service, links, sessions } = setup({});
    links.linkByPhone.mockRejectedValueOnce(new Error('db down'));
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    const result = await signIn(service);

    expect(result.accessToken).toBeTruthy();
    expect(sessions).toHaveLength(1);
    const message = String(logged.mock.calls[0]?.[0]);
    expect(message).toContain('+91******3210');
    expect(message).not.toContain(PHONE);
    logged.mockRestore();
  });

  it('records the acceptance once per policy version for an existing user', async () => {
    const { service, consents } = setup({});
    consents.push({ userId: 'user0', type: 'TERMS', version: '2020-01-01' }, { userId: 'user0', type: 'PRIVACY', version: '2020-01-01' });
    await signIn(service);
    expect(consents.slice(2)).toEqual([
      { userId: 'user0', type: 'TERMS', version: '2026-11-04', grantedAt: expect.any(Date), ip: '1.2.3.4' },
      { userId: 'user0', type: 'PRIVACY', version: '2026-11-04', grantedAt: expect.any(Date), ip: '1.2.3.4' },
    ]);
    await signIn(service);
    expect(consents).toHaveLength(4);
  });

  it('refuses a suspended account, creates no session and links nothing', async () => {
    const { service, sessions, links } = setup({ status: 'SUSPENDED' });
    const error = await signIn(service).catch((e: unknown) => e);
    expect(codeOf(error)).toBe('ACCOUNT_SUSPENDED');
    expect(sessions).toHaveLength(0);
    expect(links.linkByPhone).not.toHaveBeenCalled();
  });

  it('refuses a deleted account', async () => {
    const { service } = setup({ status: 'DELETED' });
    expect(codeOf(await signIn(service).catch((e: unknown) => e))).toBe('ACCOUNT_DELETED');
  });

  it('stores device info, falling back to the User-Agent for the device name', async () => {
    const withDevice = setup();
    await signIn(withDevice.service, { device: { name: 'Pixel 8', platform: 'android' } });
    expect(withDevice.sessions[0]?.deviceName).toBe('Pixel 8');
    expect(withDevice.sessions[0]?.platform).toBe('android');

    const withoutDevice = setup();
    await signIn(withoutDevice.service);
    expect(withoutDevice.sessions[0]?.deviceName).toBe('TestAgent/1.0');
    expect(withoutDevice.sessions[0]?.platform).toBeNull();
  });

  it('refuses sign-in when explicit terms acceptance is false or missing, before asking Google', async () => {
    for (const acceptedTerms of [false, undefined]) {
      const { service, users, sessions, google } = setup();
      const error = await signIn(service, { acceptedTerms }).catch((e: unknown) => e);
      expect(codeOf(error)).toBe('TERMS_NOT_ACCEPTED');
      expect(google.verify).not.toHaveBeenCalled();
      expect(users).toHaveLength(0);
      expect(sessions).toHaveLength(0);
    }
  });
});
