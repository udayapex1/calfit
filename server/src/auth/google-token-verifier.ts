import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { Env } from '../config/env.schema.js';

// What we keep from a Google ID token once it has been checked.
export interface GoogleIdentity {
  sub: string; // Google's stable account id; the only thing used to find the account
  email: string | null; // only when Google says it is verified
  name: string | null;
  picture: string | null;
}

// Resolves with the identity when the token is valid, or null when it is not (bad signature, wrong
// audience, expired, ...). Throws only when Google cannot be reached, which is a 503, not a 401.
export abstract class GoogleTokenVerifier {
  abstract verify(idToken: string): Promise<GoogleIdentity | null>;
}

const GOOGLE_ISSUERS = new Set([
  'accounts.google.com',
  'https://accounts.google.com',
]);

// Checks the signature against Google's published keys, the expiry, the issuer and that the token was
// issued to one of our own OAuth clients. google-auth-library caches the keys between calls.
export class RealGoogleTokenVerifier extends GoogleTokenVerifier {
  private readonly logger = new Logger(RealGoogleTokenVerifier.name);
  private readonly client = new OAuth2Client();

  constructor(private readonly clientIds: string[]) {
    super();
  }

  async verify(idToken: string): Promise<GoogleIdentity | null> {
    let payload;
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.clientIds,
      });
      payload = ticket.getPayload();
    } catch (error) {
      if (isNetworkError(error)) throw error;
      // Never log the token itself.
      this.logger.debug(
        `Google ID token rejected: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return null;
    }
    if (!payload || !payload.sub || !GOOGLE_ISSUERS.has(payload.iss))
      return null;
    return {
      sub: payload.sub,
      email:
        payload.email && payload.email_verified === true
          ? payload.email.toLowerCase()
          : null,
      name: payload.name?.trim() || null,
      picture: payload.picture ?? null,
    };
  }
}

// Fetching Google's keys failed: not the caller's fault.
function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  return (
    error.name === 'GaxiosError' ||
    error.name === 'FetchError' ||
    (typeof code === 'string' &&
      [
        'ECONNREFUSED',
        'ECONNRESET',
        'ETIMEDOUT',
        'ENOTFOUND',
        'EAI_AGAIN',
      ].includes(code))
  );
}

// Development and tests only (the env schema refuses it in production): accepts "fake-google:<sub>[:<email>]".
const FAKE_TOKEN = /^fake-google:([A-Za-z0-9_-]{1,64})(?::([^\s:]{3,254}))?$/;

export class FakeGoogleTokenVerifier extends GoogleTokenVerifier {
  constructor(private readonly nodeEnv: string) {
    super();
  }

  async verify(idToken: string): Promise<GoogleIdentity | null> {
    if (this.nodeEnv === 'production')
      throw new Error('FakeGoogleTokenVerifier cannot be used in production');
    const match = FAKE_TOKEN.exec(idToken);
    if (!match) return null;
    const [, sub, email] = match;
    return {
      sub: `fake-${sub}`,
      email: email?.toLowerCase() ?? null,
      name: null,
      picture: null,
    };
  }
}

export function createGoogleTokenVerifier(
  config: ConfigService<Env, true>,
): GoogleTokenVerifier {
  if (config.get('GOOGLE_TOKEN_VERIFIER', { infer: true }) === 'fake') {
    return new FakeGoogleTokenVerifier(config.get('NODE_ENV', { infer: true }));
  }
  const clientIds = config.get('GOOGLE_CLIENT_IDS', { infer: true }) ?? [];
  if (clientIds.length === 0)
    throw new Error('Missing configuration value: GOOGLE_CLIENT_IDS');
  return new RealGoogleTokenVerifier(clientIds);
}
