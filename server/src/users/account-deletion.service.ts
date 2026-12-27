import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const DELETED_ACCOUNT_NAME = 'Deleted account';

// Deletes an account for good, in one transaction. What identifies the person goes; what the gym must be able to
// account for (fees, payments, attendance, plans it uses) stays, attached to a user row without any identity.
// The row keeps its id because those records, and the audit trail, point at it.
//
// googleSub and phone are cleared, so the same person can sign up again later and starts with an empty account.
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async deleteAccount(userId: string, closeGyms: boolean): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        // Two requests at once: the second waits here and then finds nothing left to do.
        const locked = await tx.$queryRaw<Array<{ phone: string | null; status: string }>>`
          SELECT "phone", "status"::text AS "status" FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
        const user = locked[0];
        if (!user || user.status === 'DELETED') return;
        const now = new Date();

        const closing = await tx.gym.findMany({
          where: {
            status: 'ACTIVE',
            AND: [
              { members: { some: { userId, role: 'OWNER', status: 'ACTIVE' } } },
              { members: { none: { role: 'OWNER', status: 'ACTIVE', OR: [{ userId: null }, { userId: { not: userId } }] } } },
            ],
          },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        });
        if (closing.length > 0 && !closeGyms) {
          throw new ConflictException({
            code: 'GYMS_WILL_CLOSE',
            message: `You are the only owner of ${closing.map((g) => g.name).join(', ')}. Deleting your account closes ${closing.length === 1 ? 'it' : 'them'} for everyone.`,
          });
        }
        // Closed, not erased: members keep their streaks and can still read their fees and receipts.
        for (const gym of closing) {
          await tx.gym.update({ where: { id: gym.id }, data: { status: 'SUSPENDED' } });
          await tx.auditLog.create({
            data: { actorId: userId, gymId: gym.id, action: 'gym.closed_owner_deleted', entityType: 'gym', entityId: gym.id },
          });
        }

        const memberships = await tx.gymMember.findMany({ where: { userId }, select: { id: true } });
        const memberIds = memberships.map((m) => m.id);
        await tx.trainerAssignment.deleteMany({ where: { OR: [{ trainerId: { in: memberIds } }, { memberId: { in: memberIds } }] } });
        await tx.trainerGroupMember.deleteMany({ where: { memberId: { in: memberIds } } });
        await tx.trainerGroup.updateMany({ where: { trainerId: { in: memberIds } }, data: { trainerId: null } });
        await tx.planAssignment.updateMany({ where: { memberId: { in: memberIds }, status: 'ACTIVE' }, data: { status: 'ARCHIVED' } });
        await tx.whatsAppMessageLog.updateMany({
          where: { gymMemberId: { in: memberIds }, status: 'QUEUED' },
          data: { status: 'FAILED', failedAt: now, errorCode: 'CANCELLED_ACCOUNT_INACTIVE' },
        });
        await tx.whatsAppMessageLog.updateMany({ where: { gymMemberId: { in: memberIds } }, data: { toPhone: '' } });
        await tx.gymMember.updateMany({
          where: { userId, status: 'ACTIVE' },
          data: { status: 'REMOVED', removedAt: now },
        });
        await tx.gymMember.updateMany({ where: { userId, status: { in: ['PENDING', 'INVITED'] } }, data: { status: 'REJECTED' } });
        await tx.gymMember.updateMany({
          where: { userId },
          data: { invitedName: null, invitedPhone: null, invitedEmail: null, whatsappConsent: false, whatsappConsentAt: null },
        });
        const own = { where: { userId } };
        await tx.session.deleteMany(own);
        await tx.deviceToken.deleteMany(own);
        await tx.notification.deleteMany(own);
        await tx.notificationSettings.deleteMany(own);
        await tx.parentalConsent.deleteMany(own);
        await tx.streakEvent.deleteMany(own);
        await tx.userBadge.deleteMany(own);
        await tx.streak.deleteMany(own);
        await tx.streakPause.deleteMany(own);
        await tx.buddyStreak.deleteMany({ where: { OR: [{ userAId: userId }, { userBId: userId }] } });
        await tx.buddyInvite.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        await tx.challenge.deleteMany({ where: { OR: [{ creatorId: userId }, { opponentId: userId }] } });
        await tx.lift.deleteMany(own);
        await tx.workoutLog.deleteMany(own);
        await tx.like.deleteMany(own);
        await tx.follow.deleteMany({ where: { OR: [{ followerId: userId }, { followingId: userId }] } });
        await tx.block.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
        await tx.cheer.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        // What others were told about this person carries the name.
        await tx.notification.deleteMany({
          where: { type: { in: ['FOLLOW', 'FOLLOW_REQUEST', 'LIKE', 'COMMENT', 'CHEER', 'FRIEND_POST', 'JOIN_REQUEST', 'CIRCLE_INVITE', 'CIRCLE_UPDATE', 'CIRCLE_POKE'] }, data: { path: ['userId'], equals: userId } },
        });
        await tx.circleMember.deleteMany({ where: { OR: [{ ownerId: userId }, { memberId: userId }] } });
        await tx.homieStreak.deleteMany({ where: { ownerId: userId } });
        await tx.circlePoke.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        await tx.notification.deleteMany({
          where: { type: { in: ['CIRCLE_INVITE', 'CIRCLE_UPDATE', 'CIRCLE_POKE'] }, data: { path: ['ownerId'], equals: userId } },
        });
        // Their messages, their own Homies chat and every one-to-one chat with them.
        await tx.message.deleteMany({ where: { senderId: userId } });
        await tx.chat.deleteMany({ where: { OR: [{ ownerId: userId }, { userAId: userId }, { userBId: userId }] } });
        await tx.messageView.deleteMany(own);
        await tx.storyView.deleteMany(own);
        await tx.story.deleteMany(own); // their files go with the uploads below
        await tx.groupChallengeMember.deleteMany(own);
        await tx.groupChallenge.deleteMany({ where: { creatorId: userId } });
        await tx.chatRead.deleteMany(own);
        await tx.mute.deleteMany({ where: { OR: [{ muterId: userId }, { mutedId: userId }] } });
        await tx.comment.deleteMany({ where: { authorId: userId } });
        await tx.post.deleteMany({ where: { authorId: userId } });
        // Gym photos this person added go too, so no gym shows a deleted picture.
        const gymPhotos = await tx.mediaUpload.findMany({ where: { userId, purpose: 'GYM' }, select: { publicId: true } });
        if (gymPhotos.length > 0) await tx.gymPhoto.deleteMany({ where: { publicId: { in: gymPhotos.map((p) => p.publicId) } } });
        await tx.mediaUpload.updateMany({ where: { userId }, data: { deleteAt: now } }); // the hourly cleanup deletes the photos
        if (user.phone) await tx.otpRequest.deleteMany({ where: { phone: user.phone } });

        // Proof that consent was given and has ended stays, without the address it came from.
        await tx.consentRecord.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
        await tx.consentRecord.updateMany({ where: { userId }, data: { ip: null } });
        await tx.auditLog.updateMany({ where: { actorId: userId }, data: { ip: null } });
        await tx.auditLog.updateMany({
          where: { actorId: userId, action: 'user.username_changed' },
          data: { metadata: Prisma.DbNull },
        });

        await tx.user.update({
          where: { id: userId },
          data: {
            googleSub: null,
            email: null,
            phone: null,
            phoneVerifiedAt: null,
            username: null,
            name: DELETED_ACCOUNT_NAME, // what the gym sees next to old fees and check-ins
            avatarUrl: null,
            avatarPublicId: null,
            bio: null,
            dateOfBirth: null,
            profileCompletedAt: null,
            privacy: 'PRIVATE',
            isDiscoverable: false,
            shareAchievements: false,
            shareCheckIns: false,
            platformRole: 'NONE',
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            status: 'DELETED',
            deletedAt: now,
          },
        });
        await tx.dataDeletionRequest.create({
          data: { userId, status: 'COMPLETED', requestedAt: now, completedAt: now, notes: 'Deleted in the app' },
        });
        await tx.auditLog.create({ data: { actorId: userId, action: 'user.deleted', entityType: 'user', entityId: userId } });
      },
      { maxWait: 5_000, timeout: 30_000 },
    );
    this.logger.log('An account was deleted');
  }
}
