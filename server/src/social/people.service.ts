import { Injectable } from '@nestjs/common';
import { StreakService } from '../check-ins/streak.service.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import type { NotificationType, Prisma } from '../generated/prisma/client.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { beats } from '../workouts/lifts.js';
import { EXERCISES } from '../workouts/workouts.constants.js';
import { BuddiesService } from '../together/buddies.service.js';
import { CirclesService } from '../together/circles.service.js';
import { ChallengesService } from '../together/challenges.service.js';
import { personSelect, toPerson } from './people.js';
import type { PersonView } from './people.js';
import { CHEERS, MAX_FOLLOWING, MAX_REPORTS_PER_DAY, PEOPLE_LIMIT, REPEAT_NOTICE_HOURS } from './social.constants.js';
import type { CheerKind } from './social.constants.js';
import { adultsOnly, followRequestNotFound, notFriends, personNotFound, postNotFound } from './social-errors.js';
import type { PageQuery, ReportDto, SharingDto } from './social.schemas.js';
import { adultBornBy, followedBy, inMyGyms, reachable, visiblePosts } from './visibility.js';

const SHARING = { shareAchievements: true, shareCheckIns: true, isDiscoverable: true } as const;
const DISCOVERY_VERSION = 'discovery-v1';

export const noticeSince = (): Date => new Date(Date.now() - REPEAT_NOTICE_HOURS * 3_600_000);

@Injectable()
export class PeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly streaks: StreakService,
    private readonly buddies: BuddiesService,
    private readonly circles: CirclesService,
    private readonly challenges: ChallengesService,
  ) {}

  // ---------------------------------------------------------------- finding people

  // By name: public profiles in my gyms, public profiles that asked to be found, and people I follow already.
  // By the exact username: anyone, because they gave it to me.
  async search(me: string, q: string) {
    const part = q.replace(/[\\%_]/g, '\\$&'); // "_" is common in usernames and would match any letter
    // A name, a username, or the gym they train at.
    const byName: Prisma.UserWhereInput = {
      OR: [
        { name: { contains: part, mode: 'insensitive' } },
        { username: { contains: part.toLowerCase() } },
        { gymMemberships: { some: { status: 'ACTIVE', role: 'MEMBER', gym: { name: { contains: part, mode: 'insensitive' } } } } },
      ],
    };
    const rows = await this.prisma.user.findMany({
      where: {
        ...reachable(me),
        id: { not: me },
        OR: [
          { username: q.toLowerCase() },
          // Outside my gyms only those who chose to be found, or who joined the city board (it shows them to the city).
          { AND: [byName, { OR: [followedBy(me), { privacy: 'PUBLIC', OR: [{ isDiscoverable: true }, { cityBoard: true }, inMyGyms(me)] }] }] },
        ],
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: PEOPLE_LIMIT,
      select: personSelect(me),
    });
    const exact = (p: PersonView) => (p.username === q.toLowerCase() ? 0 : 1);
    return { items: rows.map((r) => toPerson(me, r)).sort((a, b) => exact(a) - exact(b)) };
  }

  // Public profiles in my gyms that I do not follow yet, newest members first.
  async suggestions(me: string) {
    const rows = await this.prisma.user.findMany({
      where: { ...reachable(me), ...inMyGyms(me), id: { not: me }, privacy: 'PUBLIC', followers: { none: { followerId: me } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: PEOPLE_LIMIT,
      select: personSelect(me),
    });
    return { items: rows.map((r) => toPerson(me, r)) };
  }

  // ---------------------------------------------------------------- a profile

  async profile(me: string, userId: string) {
    const row = await this.person(me, userId, {
      bio: true,
      shareAchievements: true,
      gymMemberships: {
        where: { status: 'ACTIVE' as const },
        select: { gym: { select: { id: true, name: true, members: { where: { userId: me, status: 'ACTIVE' as const }, select: { id: true } } } } },
        orderBy: { createdAt: 'asc' as const },
      },
    });
    const person = toPerson(me, row);
    const { isMe, follow, friends } = person.relation;
    const open = isMe || !person.isPrivate || follow === 'FOLLOWING';
    // Everyone sees the same numbers, also when some of those people are hidden from them in the list.
    const accepted = { status: 'ACCEPTED' as const };
    const [followers, following, cheer, stats] = await Promise.all([
      this.prisma.follow.count({ where: { followingId: userId, ...accepted } }),
      this.prisma.follow.count({ where: { followerId: userId, ...accepted } }),
      friends ? this.prisma.cheer.count({ where: { fromId: me, toId: userId, day: fromDateOnly(istDateString()) } }) : 0,
      open && (isMe || row.shareAchievements) ? this.stats(userId) : null,
    ]);
    // The gym of a stranger says where to find them. It is shown to friends and to people of the same gym.
    const gyms = new Map(
      row.gymMemberships.filter((m) => isMe || friends || m.gym.members.length > 0).map((m) => [m.gym.id, m.gym.name] as const),
    );
    return {
      ...person,
      bio: open ? row.bio : null,
      followersCount: followers,
      followingCount: following,
      canSeeActivity: open,
      gyms: [...gyms].map(([gymId, name]) => ({ gymId, name })),
      stats,
      canCheer: friends && cheer === 0,
    };
  }

  // The volume and the workouts themselves stay with the person; this is what they show.
  private async stats(userId: string) {
    const [streak, lifts] = await Promise.all([
      this.streaks.myStreak(userId),
      this.prisma.lift.findMany({ where: { userId, status: { not: 'REJECTED' } } }),
    ]);
    const records = EXERCISES.flatMap(({ key, name }) => {
      const best = lifts
        .filter((l) => l.exercise === key)
        .map((l) => ({ weightKg: Number(l.weightKg), reps: l.reps, performedOn: toDateOnly(l.performedOn), verified: l.status === 'VERIFIED' }))
        .reduce<{ weightKg: number; reps: number; performedOn: string; verified: boolean } | null>(
          (a, b) => (!a || beats(b, a) || (!beats(a, b) && b.verified && !a.verified) ? b : a),
          null,
        );
      return best ? [{ exercise: key, name, ...best }] : [];
    });
    return {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      badges: streak.badges.map(({ code, name, threshold }) => ({ code, name, threshold })),
      records,
    };
  }

  // Followers or following of a profile I may open. People I cannot see are left out.
  async connections(me: string, userId: string, side: 'followers' | 'following', { limit, cursor }: PageQuery) {
    const row = await this.person(me, userId, {});
    const target = toPerson(me, row);
    if (!target.relation.isMe && target.isPrivate && target.relation.follow !== 'FOLLOWING') return { items: [], nextCursor: null };

    const other = side === 'followers' ? 'follower' : 'following';
    const key = (id: string) =>
      side === 'followers' ? { followerId: id, followingId: userId } : { followerId: userId, followingId: id };
    if (cursor) {
      const known = await this.prisma.follow.findUnique({ where: { followerId_followingId: key(cursor) }, select: { status: true } });
      if (!known) throw issuesToException([{ message: 'Invalid cursor', path: ['cursor'] }]);
    }
    const rows = await this.prisma.follow.findMany({
      where: {
        status: 'ACCEPTED',
        ...(side === 'followers' ? { followingId: userId } : { followerId: userId }),
        [other]: { OR: [{ id: me }, reachable(me)] },
      },
      orderBy: [{ createdAt: 'desc' }, side === 'followers' ? { followerId: 'asc' } : { followingId: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { followerId_followingId: key(cursor) }, skip: 1 } : {}),
      select: { follower: { select: personSelect(me) }, following: { select: personSelect(me) } },
    });
    const items = rows.slice(0, limit).map((r) => toPerson(me, r[other]));
    return { items, nextCursor: rows.length > limit ? items[items.length - 1]!.userId : null };
  }

  // ---------------------------------------------------------------- following

  // A public profile is followed at once; a private one is asked. Doing it twice changes nothing.
  async follow(me: string, userId: string) {
    const myself = await this.adult(me);
    if (userId === me) throw conflict('CANNOT_FOLLOW_YOURSELF', 'This is your own profile.');
    const row = await this.person(me, userId, {});
    if (row.followers.length > 0) return toPerson(me, row);
    if ((await this.prisma.follow.count({ where: { followerId: me } })) >= MAX_FOLLOWING) {
      throw conflict('TOO_MANY_FOLLOWING', `You can follow up to ${MAX_FOLLOWING} people.`);
    }
    const status = row.privacy === 'PUBLIC' ? 'ACCEPTED' : 'PENDING';
    const added = await this.prisma.follow.createMany({ data: [{ followerId: me, followingId: userId, status }], skipDuplicates: true });
    if (added.count === 1) {
      const name = myself.name ?? 'Someone';
      if (status === 'PENDING') await this.tell(userId, 'FOLLOW_REQUEST', me, 'New follow request', `${name} wants to follow you.`);
      else await this.tell(userId, 'FOLLOW', me, 'New follower', `${name} follows you now.`);
    }
    return this.personView(me, userId);
  }

  // Also takes back a request that has not been answered.
  async unfollow(me: string, userId: string) {
    await this.person(me, userId, {});
    await this.prisma.follow.deleteMany({ where: { followerId: me, followingId: userId } });
    return this.personView(me, userId);
  }

  // They are not told.
  async removeFollower(me: string, userId: string) {
    await this.person(me, userId, {});
    await this.prisma.follow.deleteMany({ where: { followerId: userId, followingId: me } });
    return this.personView(me, userId);
  }

  async requests(me: string) {
    const rows = await this.prisma.follow.findMany({
      where: { followingId: me, status: 'PENDING', follower: reachable(me) },
      orderBy: [{ createdAt: 'desc' }, { followerId: 'asc' }],
      take: 100,
      select: { follower: { select: personSelect(me) } },
    });
    return { items: rows.map((r) => toPerson(me, r.follower)) };
  }

  async answerRequest(me: string, userId: string, accept: boolean) {
    await this.person(me, userId, {});
    const where = { followerId: userId, followingId: me, status: 'PENDING' as const };
    const changed = accept
      ? await this.prisma.follow.updateMany({ where, data: { status: 'ACCEPTED' } })
      : await this.prisma.follow.deleteMany({ where });
    if (changed.count === 0) throw followRequestNotFound();
    if (accept) {
      const myself = await this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: { name: true } });
      await this.tell(userId, 'FOLLOW', me, 'Follow request accepted', `You follow ${myself.name ?? 'them'} now.`);
    }
    return this.personView(me, userId);
  }

  async cheer(me: string, userId: string, kind: CheerKind) {
    const myself = await this.adult(me);
    const person = await this.personView(me, userId);
    if (!person.relation.friends) throw notFriends();
    try {
      await this.prisma.cheer.create({ data: { fromId: me, toId: userId, kind, day: fromDateOnly(istDateString()) } });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('ALREADY_CHEERED', `You have cheered ${person.name ?? 'them'} today. Try again tomorrow.`);
      throw error;
    }
    await this.notifications.dispatch([
      { userId, type: 'CHEER', title: `${myself.name ?? 'A friend'} cheers you on`, body: CHEERS[kind], data: { userId: me } },
    ]);
    return { sent: true };
  }

  // ---------------------------------------------------------------- blocking and reporting

  async blocked(me: string) {
    const rows = await this.prisma.block.findMany({
      where: { blockerId: me, blocked: { status: 'ACTIVE' } },
      orderBy: [{ createdAt: 'desc' }, { blockedId: 'asc' }],
      select: { blocked: { select: { id: true, name: true, username: true, avatarUrl: true } } },
    });
    return { items: rows.map(({ blocked: b }) => ({ userId: b.id, name: b.name, username: b.username, avatarUrl: b.avatarUrl })) };
  }

  // Ends the following both ways. From then on neither sees the other here. They are not told.
  async block(me: string, userId: string): Promise<void> {
    if (userId === me) throw conflict('CANNOT_BLOCK_YOURSELF', 'This is your own profile.');
    if (!isUuid(userId) || (await this.prisma.user.count({ where: { id: userId, status: 'ACTIVE' } })) === 0) throw personNotFound();
    await this.prisma.$transaction([
      this.prisma.block.createMany({ data: [{ blockerId: me, blockedId: userId }], skipDuplicates: true }),
      this.prisma.follow.deleteMany({
        where: { OR: [{ followerId: me, followingId: userId }, { followerId: userId, followingId: me }] },
      }),
    ]);
    await Promise.all([this.buddies.endBetween(me, userId), this.circles.endBetween(me, userId), this.challenges.endBetween(me, userId)]);
  }

  async unblock(me: string, userId: string): Promise<void> {
    if (isUuid(userId)) await this.prisma.block.deleteMany({ where: { blockerId: me, blockedId: userId } });
  }

  // Works after blocking too: people often block first.
  async reportPerson(me: string, userId: string, dto: ReportDto) {
    if (userId === me || !isUuid(userId) || (await this.prisma.user.count({ where: { id: userId, status: 'ACTIVE' } })) === 0) {
      throw personNotFound();
    }
    return this.report(me, 'USER', userId, dto);
  }

  async reportPost(me: string, postId: string, dto: ReportDto) {
    const post = isUuid(postId)
      ? await this.prisma.post.findFirst({ where: { AND: [visiblePosts(me), { id: postId, authorId: { not: me } }] }, select: { id: true } })
      : null;
    if (!post) throw postNotFound();
    return this.report(me, 'POST', postId, dto);
  }

  async report(me: string, targetType: 'USER' | 'POST' | 'COMMENT', targetId: string, dto: ReportDto) {
    const open = await this.prisma.report.count({ where: { reporterId: me, targetType, targetId, status: { in: ['OPEN', 'REVIEWING'] } } });
    if (open > 0) return { received: true }; // one open report by one person about one thing is enough
    const today = await this.prisma.report.count({ where: { reporterId: me, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (today >= MAX_REPORTS_PER_DAY) throw tooMany('TOO_MANY_REPORTS', 'You have sent many reports today. Please try again tomorrow.');
    await this.prisma.report.create({
      data: { reporterId: me, targetType, targetId, reason: dto.reason, details: dto.details || null },
    });
    return { received: true };
  }

  // ---------------------------------------------------------------- settings

  sharing(me: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: SHARING });
  }

  async setSharing(me: string, dto: SharingDto, ip: string | undefined) {
    // Switching something off must always work, whatever the age.
    if (dto.isDiscoverable || dto.shareCheckIns) await this.adult(me);
    const data = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined)) as SharingDto;
    return this.prisma.$transaction(async (tx) => {
      const [before] = await tx.$queryRaw<Array<{ isDiscoverable: boolean }>>`
        SELECT "isDiscoverable" FROM "users" WHERE "id" = ${me}::uuid FOR UPDATE`;
      if (dto.isDiscoverable !== undefined && dto.isDiscoverable !== before?.isDiscoverable) {
        if (dto.isDiscoverable) {
          await tx.consentRecord.create({ data: { userId: me, type: 'DISCOVERY', version: DISCOVERY_VERSION, ip: ip ?? null } });
        } else {
          await tx.consentRecord.updateMany({ where: { userId: me, type: 'DISCOVERY', revokedAt: null }, data: { revokedAt: new Date() } });
        }
      }
      return tx.user.update({ where: { id: me }, data, select: SHARING });
    });
  }

  // ---------------------------------------------------------------- shared steps

  // Someone I may see, or myself.
  private async person<S extends Prisma.UserSelect>(me: string, userId: string, more: S) {
    const row = isUuid(userId)
      ? await this.prisma.user.findFirst({
          where: userId === me ? { id: me } : { ...reachable(me), id: userId },
          select: { ...more, ...personSelect(me) },
        })
      : null;
    if (!row) throw personNotFound();
    return row as Prisma.UserGetPayload<{ select: S & ReturnType<typeof personSelect> }> &
      Prisma.UserGetPayload<{ select: ReturnType<typeof personSelect> }>;
  }

  private async personView(me: string, userId: string): Promise<PersonView> {
    return toPerson(me, await this.person(me, userId, {}));
  }

  async adult(me: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: me, profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } },
      select: { name: true },
    });
    if (!user) throw adultsOnly();
    return user;
  }

  // Following, unfollowing and following again tells once.
  private async tell(to: string, type: NotificationType, me: string, title: string, body: string): Promise<void> {
    const told = await this.prisma.notification.findFirst({
      where: { userId: to, type, title, createdAt: { gte: noticeSince() }, data: { path: ['userId'], equals: me } },
      select: { id: true },
    });
    if (told) return;
    const who = await this.prisma.user.findUnique({ where: { id: me }, select: { avatarUrl: true } });
    await this.notifications.dispatch([{ userId: to, type, title, body, image: who?.avatarUrl, data: { userId: me } }]);
  }
}
