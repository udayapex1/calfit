import { Injectable, NotFoundException } from '@nestjs/common';
import { maskPhone } from '../auth/validation.js';
import { isUuid } from '../common/uuid.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListUsersQuery } from './admin.schemas.js';

const userNotFound = () => new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

// People, as the CALFIT team sees them in the admin panel. Phones are masked; dates of birth are not shown.
const USER_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatarUrl: true,
  status: true,
  platformRole: true,
  createdAt: true,
  gymMemberships: {
    where: { status: { in: ['ACTIVE', 'PENDING', 'INVITED'] } },
    orderBy: { createdAt: 'asc' },
    select: { role: true, status: true, gym: { select: { id: true, name: true } } },
  },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

const toUserView = ({ gymMemberships, ...u }: UserRow) => ({
  ...u,
  gyms: gymMemberships.map((m) => ({ gymId: m.gym.id, gymName: m.gym.name, role: m.role, status: m.status })),
});

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  // Newest first. Deleted accounts only when asked for.
  async list({ q, status, role, limit, cursor }: ListUsersQuery) {
    const found = await this.prisma.user.findMany({
      where: {
        status: status ?? { not: 'DELETED' },
        ...(role ? { platformRole: role } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { username: { contains: q.toLowerCase().replace(/^@/, '') } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: USER_SELECT,
    });
    const rows = found.slice(0, limit);
    return { items: rows.map(toUserView), nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  async get(userId: string) {
    if (!isUuid(userId)) throw userNotFound();
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...USER_SELECT,
        phone: true,
        phoneVerifiedAt: true,
        bio: true,
        profileCompletedAt: true,
        privacy: true,
        followersCount: true,
        followingCount: true,
        postsCount: true,
        deletedAt: true,
        streak: { select: { currentStreak: true, longestStreak: true, totalCheckIns: true, lastCheckInDate: true } },
      },
    });
    if (!user) throw userNotFound();
    const [lastCheckIn, sessions, lastSession, reportsAgainst, reportsFiled] = await Promise.all([
      this.prisma.checkIn.findFirst({
        where: { userId, voidedAt: null },
        orderBy: { checkedInAt: 'desc' },
        select: { checkedInAt: true, gym: { select: { name: true } } },
      }),
      this.prisma.session.count({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } } }),
      this.prisma.session.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true, platform: true } }),
      this.prisma.report.count({ where: { targetType: 'USER', targetId: userId } }),
      this.prisma.report.count({ where: { reporterId: userId } }),
    ]);
    const { phone, phoneVerifiedAt, streak, ...rest } = user;
    return {
      ...toUserView(rest),
      phoneMasked: phone ? maskPhone(phone) : null,
      phoneVerified: phone !== null && phoneVerifiedAt !== null,
      bio: rest.bio,
      profileCompleted: rest.profileCompletedAt !== null,
      privacy: rest.privacy,
      followersCount: rest.followersCount,
      followingCount: rest.followingCount,
      postsCount: rest.postsCount,
      deletedAt: rest.deletedAt,
      streak: streak ?? null,
      lastCheckIn: lastCheckIn ? { at: lastCheckIn.checkedInAt, gymName: lastCheckIn.gym.name } : null,
      activeSessions: sessions,
      lastSignIn: lastSession ? { at: lastSession.createdAt, platform: lastSession.platform } : null,
      reportsAgainst,
      reportsFiled,
    };
  }
}
