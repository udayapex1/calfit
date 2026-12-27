import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Env } from '../config/env.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { readNumber } from './auth-config.js';
import { TERMS_VERSION } from './auth.constants.js';
import type { ClientDetails } from './client-info.decorator.js';
import { GoogleTokenVerifier } from './google-token-verifier.js';
import type { GoogleIdentity } from './google-token-verifier.js';
import { GymMemberLinkService } from './gym-member-link.service.js';
import { generateRefreshToken, hashRefreshToken } from './token.crypto.js';
import { maskPhone } from './validation.js';

const POLICY_CONSENTS = ['TERMS', 'PRIVACY'] as const;

export interface GoogleSignInInput {
  idToken: string;
  acceptedTerms?: boolean | undefined;
  device?: { name?: string | undefined; platform?: string | undefined } | undefined;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshExpiresAt: string;
  isNewUser: boolean;
  user: {
    id: string;
    username: string | null;
    name: string | null;
    avatarUrl: string | null;
    // Optional. Until it is true, gym invitations made for a number cannot reach this account.
    phoneVerified: boolean;
    profileCompleted: boolean;
  };
}

// Prisma errors are recognised by name and code, so this file does not import the generated client.
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'PrismaClientKnownRequestError' &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function assertCanSignIn(status: string): void {
  if (status === 'SUSPENDED') {
    throw new ForbiddenException({
      code: 'ACCOUNT_SUSPENDED',
      message: 'This account has been suspended.',
    });
  }
  if (status === 'DELETED') {
    throw new ForbiddenException({
      code: 'ACCOUNT_DELETED',
      message: 'This account is no longer available.',
    });
  }
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
    private readonly google: GoogleTokenVerifier,
    private readonly jwt: JwtService,
    private readonly memberLinks: GymMemberLinkService,
  ) {
    this.accessTtlSeconds = readNumber(config, 'JWT_ACCESS_TTL_SECONDS');
    this.refreshTtlDays = readNumber(config, 'REFRESH_TTL_DAYS');
  }

  // Trainer invitations sent to the Google email. Best effort, like the phone.
  private async linkInvitedByEmail(userId: string, email: string): Promise<void> {
    try {
      await this.memberLinks.linkByEmail(userId, email);
    } catch (error) {
      this.logger.error('Could not link trainer invitations by email', error instanceof Error ? error.stack : String(error));
    }
  }

  // Never throws: linking is best effort and must not block sign-in. Anything that fails is
  // retried automatically at the next sign-in, because unlinked rows stay unlinked.
  private async linkInvitedMemberships(
    userId: string,
    phone: string,
    ip: string | undefined,
  ): Promise<void> {
    try {
      await this.memberLinks.linkByPhone(userId, phone, ip);
    } catch (error) {
      this.logger.error(
        `Could not link invited memberships for ${maskPhone(phone)}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // Google is the only way in. Registration and login are the same call: a valid Google ID token signs you in,
  // and creates the account first if this Google account is new. A phone number can be added later (optional).
  async signInWithGoogle(input: GoogleSignInInput, client: ClientDetails): Promise<LoginResult> {
    if (input.acceptedTerms !== true) {
      throw new BadRequestException({
        code: 'TERMS_NOT_ACCEPTED',
        message: 'You must accept the Terms and Privacy Policy to continue.',
      });
    }
    const identity = await this.verifyGoogleToken(input.idToken);

    let created: Awaited<ReturnType<AuthService['createSession']>>;
    try {
      created = await this.createSession(identity, input, client);
    } catch (error) {
      // Two first sign-ins with the same Google account at the same moment: one created the user, so
      // the other finds it on a second try.
      if (!isUniqueViolation(error)) throw error;
      created = await this.createSession(identity, input, client);
    }
    const { user, session, isNewUser, refreshToken, refreshExpiresAt } = created;

    // Best effort: connect memberships that were created for this phone number since the last sign-in.
    // Only for a verified phone; a new account is linked when its phone is verified. Never throws.
    if (user.phone && user.phoneVerifiedAt) await this.linkInvitedMemberships(user.id, user.phone, client.ip);
    if (user.email) await this.linkInvitedByEmail(user.id, user.email);

    const accessToken = await this.jwt.signAsync(
      { sub: user.id, sid: session.id },
      { expiresIn: this.accessTtlSeconds },
    );

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTtlSeconds,
      refreshExpiresAt: refreshExpiresAt.toISOString(),
      isNewUser,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        avatarUrl: user.avatarUrl,
        phoneVerified: user.phone !== null && user.phoneVerifiedAt !== null,
        profileCompleted: user.profileCompletedAt !== null,
      },
    };
  }

  private async verifyGoogleToken(idToken: string): Promise<GoogleIdentity> {
    let identity: GoogleIdentity | null;
    try {
      identity = await this.google.verify(idToken);
    } catch (error) {
      this.logger.error(
        'Could not verify a Google ID token',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException({
        code: 'GOOGLE_UNAVAILABLE',
        message: 'Could not reach Google to check your sign-in. Please try again.',
      });
    }
    if (!identity) {
      throw new UnauthorizedException({
        code: 'GOOGLE_TOKEN_INVALID',
        message: 'Google sign-in failed. Please try again.',
      });
    }
    return identity;
  }

  // One transaction: find or create the user, record the policy consents, open the session.
  private async createSession(identity: GoogleIdentity, input: GoogleSignInInput, client: ClientDetails) {
    const now = new Date();
    const refreshToken = generateRefreshToken();
    const refreshExpiresAt = new Date(now.getTime() + this.refreshTtlDays * 86_400_000);

    const result = await this.prisma.$transaction(async (tx) => {
      let isNewUser = false;
      let user = await tx.user.findUnique({ where: { googleSub: identity.sub } });

      if (!user) {
        isNewUser = true;
        user = await tx.user.create({ data: { googleSub: identity.sub, email: identity.email } });
      } else {
        assertCanSignIn(user.status);
        // Keep the contact email current. Only a verified email is ever stored.
        if (identity.email && identity.email !== user.email) {
          user = await tx.user.update({ where: { id: user.id }, data: { email: identity.email } });
        }
      }

      // Every sign-in carries an explicit acceptance (checked above). It is stored once per document and policy
      // version, so people who signed up earlier get a new record when TERMS_VERSION changes.
      const recorded = isNewUser
        ? []
        : await tx.consentRecord.findMany({
            where: { userId: user.id, type: { in: [...POLICY_CONSENTS] }, version: TERMS_VERSION, revokedAt: null },
            select: { type: true },
          });
      const userId = user.id;
      const missing = POLICY_CONSENTS.filter((type) => !recorded.some((row) => row.type === type));
      if (missing.length > 0) {
        await tx.consentRecord.createMany({
          data: missing.map((type) => ({ userId, type, version: TERMS_VERSION, grantedAt: now, ip: client.ip ?? null })),
        });
      }

      const session = await tx.session.create({
        data: {
          userId: user.id,
          refreshTokenHash: hashRefreshToken(refreshToken),
          deviceName: input.device?.name ?? client.userAgent?.slice(0, 200) ?? null,
          platform: input.device?.platform ?? null,
          ip: client.ip ?? null,
          expiresAt: refreshExpiresAt,
        },
      });

      return { user, session, isNewUser };
    });
    return { ...result, refreshToken, refreshExpiresAt };
  }
}
