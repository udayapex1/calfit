import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ParentalConsentPolicy } from '../common/profile/parental-consent.policy.js';
import { buildProfileStatus } from '../common/profile/profile-status.js';
import type { ProfileStatus } from '../common/profile/profile-status.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OtpService } from './otp.service.js';

export interface MeResult extends ProfileStatus {
  id: string;
  phone: string | null;
  phoneVerified: boolean;
  email: string | null;
  // false while text messages are off: the app hides "Add your mobile number".
  smsAvailable: boolean;
  username: string | null;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;
  privacy: string;
  createdAt: string;
  // CALFIT's own team: ADMIN opens the admin panel in the web dashboard. NONE for everyone else.
  platformRole: 'NONE' | 'MODERATOR' | 'ADMIN';
  gyms: Array<{ gymId: string; gymName: string; role: string; status: string }>;
}

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: ParentalConsentPolicy,
    private readonly otp: OtpService,
  ) {}

  async getMe(userId: string): Promise<MeResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        phoneVerifiedAt: true,
        email: true,
        username: true,
        name: true,
        avatarUrl: true,
        bio: true,
        privacy: true,
        dateOfBirth: true,
        profileCompletedAt: true,
        createdAt: true,
        platformRole: true,
        parentalConsent: { select: { guardianPhone: true, verifiedAt: true } },
        gymMemberships: {
          where: { status: { in: ['INVITED', 'PENDING', 'ACTIVE'] } },
          orderBy: { createdAt: 'asc' },
          select: { gymId: true, role: true, status: true, gym: { select: { name: true } } },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'SESSION_INVALID',
        message: 'This session is no longer valid.',
      });
    }

    const policy = await this.policy.get();
    const phoneVerified = user.phone !== null && user.phoneVerifiedAt !== null;
    const status = buildProfileStatus(
      {
        dateOfBirth: user.dateOfBirth,
        profileCompletedAt: user.profileCompletedAt,
        parentalConsent: user.parentalConsent,
      },
      policy,
      new Date(),
    );

    return {
      id: user.id,
      phone: phoneVerified ? user.phone : null,
      phoneVerified,
      email: user.email,
      smsAvailable: this.otp.available,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      privacy: user.privacy,
      createdAt: user.createdAt.toISOString(),
      platformRole: user.platformRole,
      gyms: user.gymMemberships.map((m) => ({
        gymId: m.gymId,
        gymName: m.gym.name,
        role: m.role,
        status: m.status,
      })),
      ...status,
    };
  }
}