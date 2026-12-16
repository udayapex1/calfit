import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GymMemberLinkService } from './gym-member-link.service.js';
import { OtpService } from './otp.service.js';
import type { OtpRequestResult } from './otp.service.js';
import { maskPhone } from './validation.js';

export interface PhoneVerifiedResult {
  phoneVerified: true;
  phoneMasked: string;
  // Gym memberships set up in advance for this number (member import, trainer invite) that are now linked.
  linkedGyms: number;
}

const alreadyVerified = (): ConflictException =>
  new ConflictException({
    code: 'PHONE_ALREADY_VERIFIED',
    message: 'Your phone number is already verified.',
  });

const inUse = (): ConflictException =>
  new ConflictException({
    code: 'PHONE_ALREADY_IN_USE',
    message: 'This phone number belongs to another account.',
  });

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'PrismaClientKnownRequestError' &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

// After the first Google sign-in, the user proves they own a phone number with an OTP. Until then
// JwtAuthGuard keeps the rest of the API closed. One number belongs to one account, and it is set once.
@Injectable()
export class PhoneVerificationService {
  private readonly logger = new Logger(PhoneVerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly memberLinks: GymMemberLinkService,
  ) {}

  async requestCode(
    userId: string,
    phone: string,
    ip: string | undefined,
  ): Promise<OtpRequestResult> {
    await this.assertCanClaim(userId, phone);
    // Same rate limits as before: resend cooldown, per phone and per IP per hour.
    return this.otp.requestOtp(phone, ip);
  }

  async verify(
    userId: string,
    phone: string,
    code: string,
    ip: string | undefined,
  ): Promise<PhoneVerifiedResult> {
    // Checked before the code is consumed, so a refused number does not burn the code.
    await this.assertCanClaim(userId, phone);
    await this.otp.verifyOtp(phone, code); // throws the OTP_* errors

    try {
      const updated = await this.prisma.user.updateMany({
        where: { id: userId, phoneVerifiedAt: null },
        data: { phone, phoneVerifiedAt: new Date() },
      });
      if (updated.count !== 1) throw alreadyVerified();
    } catch (error) {
      // Another account verified the same number in the meantime.
      if (isUniqueViolation(error)) throw inUse();
      throw error;
    }

    const linkedGyms = await this.linkInvitedMemberships(userId, phone, ip);
    return { phoneVerified: true, phoneMasked: maskPhone(phone), linkedGyms };
  }

  private async assertCanClaim(userId: string, phone: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phoneVerifiedAt: true },
    });
    if (!user) {
      throw new UnauthorizedException({
        code: 'SESSION_INVALID',
        message: 'This session is no longer valid.',
      });
    }
    if (user.phoneVerifiedAt) throw alreadyVerified();

    const owner = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    if (owner && owner.id !== userId) throw inUse();
  }

  // Best effort, never throws: a failure is retried at the next sign-in or refresh.
  private async linkInvitedMemberships(
    userId: string,
    phone: string,
    ip: string | undefined,
  ): Promise<number> {
    try {
      const { linked } = await this.memberLinks.linkByPhone(userId, phone, ip);
      return linked.length;
    } catch (error) {
      this.logger.error(
        `Could not link invited memberships for ${maskPhone(phone)}`,
        error instanceof Error ? error.stack : String(error),
      );
      return 0;
    }
  }
}
