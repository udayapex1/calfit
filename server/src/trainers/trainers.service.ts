import { Injectable, Logger } from '@nestjs/common';
import { maskPhone } from '../auth/validation.js';
import { pageByName } from '../common/name-page.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { SITE } from '../email/email-template.js';
import { EmailService } from '../email/email.service.js';
import { gymForbidden, tooMany } from '../gyms/gym-errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { trainerMemberLinks } from './trainer-groups.service.js';
import {
  alreadyTrainer,
  invitationNotFound,
  memberNotActive,
  memberNotFound,
  trainerAssignmentNotFound,
  trainerExists,
  trainerIsOwner,
  trainerNotActive,
  trainerNotFound,
  trainerNotRemovable,
} from './trainer-errors.js';
import type { AssignedMembersQuery, InviteTrainerDto, ListTrainersQuery } from './trainers.schemas.js';

export interface TrainerItem {
  trainerId: string;
  userId: string | null;
  status: string;
  registered: boolean;
  name: string | null;
  username: string | null;
  avatarUrl: string | null;
  phone: string | null; // full number only for ACTIVE and INVITED trainers, as in the member list
  phoneMasked: string | null;
  email: string | null; // invited by email, or the account's email; only for ACTIVE and INVITED trainers
  joinedAt: string | null;
  addedAt: string;
  removedAt: string | null;
  assignedMembers: number; // ACTIVE members currently assigned
}

export interface AssignedMember {
  memberId: string;
  userId: string | null;
  name: string | null;
  username: string | null;
  avatarUrl: string | null;
  assignedAt: string;
  direct: boolean; // given to the trainer one by one
  groups: string[]; // and the trainer's groups the member is in
}

export interface AssignResult {
  trainerId: string;
  memberId: string;
  assignedAt: string;
  created: boolean;
}

const TRAINER_SELECT = {
  id: true,
  status: true,
  userId: true,
  invitedName: true,
  invitedPhone: true,
  invitedEmail: true,
  joinedAt: true,
  removedAt: true,
  createdAt: true,
  user: { select: { name: true, username: true, avatarUrl: true, phone: true, email: true } },
} as const;

interface TrainerRow {
  id: string;
  status: string;
  userId: string | null;
  invitedName: string | null;
  invitedPhone: string | null;
  invitedEmail: string | null;
  joinedAt: Date | null;
  removedAt: Date | null;
  createdAt: Date;
  user: { name: string | null; username: string | null; avatarUrl: string | null; phone: string | null; email: string | null } | null;
}

const FULL_PHONE_STATUSES = new Set(['ACTIVE', 'INVITED']);
const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

function toTrainerItem(row: TrainerRow, assignedMembers: number): TrainerItem {
  const rawPhone = row.user?.phone ?? row.invitedPhone;
  return {
    trainerId: row.id,
    userId: row.userId,
    status: row.status,
    registered: row.userId !== null,
    name: row.user?.name ?? row.invitedName,
    username: row.user?.username ?? null,
    avatarUrl: row.user?.avatarUrl ?? null,
    phone: rawPhone && FULL_PHONE_STATUSES.has(row.status) ? rawPhone : null,
    phoneMasked: rawPhone ? maskPhone(rawPhone) : null,
    email: FULL_PHONE_STATUSES.has(row.status) ? (row.invitedEmail ?? row.user?.email ?? null) : null,
    joinedAt: iso(row.joinedAt),
    addedAt: row.createdAt.toISOString(),
    removedAt: iso(row.removedAt),
    assignedMembers,
  };
}

const RESEND_AFTER_MS = 5 * 60_000;

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly notifications: NotificationsService,
    private readonly emails: EmailService,
  ) {}

  // A1. The same rules as adding a member, for the TRAINER role. A removed trainer row is reused.
  async invite(ownerId: string, gymId: string, dto: InviteTrainerDto, ip: string | undefined): Promise<TrainerItem> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    const phone = dto.phone ?? null;
    const email = dto.email ?? null;

    const owner = await this.prisma.user.findUnique({ where: { id: ownerId }, select: { phone: true, email: true, name: true } });
    if ((phone && owner?.phone === phone) || (email && owner?.email === email)) throw trainerIsOwner();

    // Someone with an account already: by their verified phone, or by the one active account with this Google email.
    const byPhone = phone ? await this.prisma.user.findFirst({ where: { phone, phoneVerifiedAt: { not: null } }, select: { id: true } }) : null;
    const byEmail = email ? await this.prisma.user.findMany({ where: { email, status: 'ACTIVE' }, select: { id: true }, take: 2 }) : [];
    const person = byPhone?.id ?? (byEmail.length === 1 ? byEmail[0]!.id : null);

    // An earlier row for this person: by the invited number or email, or through their account.
    const existing = await this.prisma.gymMember.findFirst({
      where: {
        gymId,
        role: 'TRAINER',
        OR: [...(phone ? [{ invitedPhone: phone }] : []), ...(email ? [{ invitedEmail: email }] : []), ...(person ? [{ userId: person }] : [])],
      },
      select: { id: true, status: true, userId: true },
    });
    if (existing && existing.status !== 'REMOVED') throw trainerExists();

    let trainerId: string;
    let linkedUser: string | null;
    try {
      [trainerId, linkedUser] = await this.prisma.$transaction(async (tx) => {
        const userId = existing?.userId ?? person;
        const fields = { status: 'INVITED' as const, invitedName: dto.name, invitedPhone: phone, invitedEmail: email, userId };
        let id: string;
        if (existing) {
          const result = await tx.gymMember.updateMany({
            where: { id: existing.id, status: 'REMOVED' },
            data: { ...fields, removedAt: null, approvedAt: null },
          });
          if (result.count !== 1) throw trainerExists();
          id = existing.id;
        } else {
          id = (await tx.gymMember.create({ data: { gymId, role: 'TRAINER', ...fields }, select: { id: true } })).id;
        }
        await tx.auditLog.create({
          data: {
            actorId: ownerId,
            gymId,
            action: 'trainer.invited',
            entityType: 'gym_member',
            entityId: id,
            metadata: { reInvited: existing !== null, byEmail: email !== null, byPhone: phone !== null },
            ip: ip ?? null,
          },
        });
        return [id, userId] as const;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw trainerExists();
      throw error;
    }
    await this.tellInvited(gymId, trainerId, linkedUser, email, owner?.name ?? null);
    const row = await this.prisma.gymMember.findUniqueOrThrow({ where: { id: trainerId }, select: TRAINER_SELECT });
    return toTrainerItem(row, 0);
  }

  // Sends the invitation email again, at most once every few minutes.
  async resend(ownerId: string, gymId: string, trainerIdParam: string): Promise<{ sent: boolean }> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    const row = await this.findTrainerRow(gymId, trainerIdParam);
    if (row.status !== 'INVITED') throw invitationNotFound();
    const full = await this.prisma.gymMember.findUniqueOrThrow({ where: { id: row.id }, select: { invitedEmail: true, userId: true } });
    const recent = await this.prisma.auditLog.count({
      where: { gymId, entityId: row.id, action: { in: ['trainer.invited', 'trainer.invite_resent'] }, createdAt: { gte: new Date(Date.now() - RESEND_AFTER_MS) } },
    });
    if (recent > 0) throw tooMany('INVITE_SENT_RECENTLY', 'The invitation was sent a moment ago. Try again in a few minutes.');
    const owner = await this.prisma.user.findUnique({ where: { id: ownerId }, select: { name: true } });
    await this.prisma.auditLog.create({ data: { actorId: ownerId, gymId, action: 'trainer.invite_resent', entityType: 'gym_member', entityId: row.id, metadata: {} } });
    await this.tellInvited(gymId, row.id, full.userId, full.invitedEmail, owner?.name ?? null);
    return { sent: true };
  }

  // A notice in the app for someone with an account, and an email when there is an address. Never throws.
  private async tellInvited(gymId: string, trainerRowId: string, userId: string | null, email: string | null, ownerName: string | null): Promise<void> {
    try {
      const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
      if (!gym) return;
      const title = `${gym.name} invites you as a trainer`;
      if (userId) {
        await this.notifications.dispatch([{ userId, type: 'TRAINER_INVITE', title, body: 'Open CALFIT and accept to see your members.', data: { gymId, trainerId: trainerRowId } }]);
      }
      if (email) {
        await this.emails.send([{
          userId,
          to: email,
          subject: title,
          switch: 'emailGym',
          letter: {
            look: 'welcome',
            from: gym.name,
            title: 'Come train with us',
            text:
              `${ownerName ?? 'The owner'} invited you to be a trainer at ${gym.name} on CALFIT.\n\n` +
              `Get the CALFIT app and sign in with Google using this email address, ${email}. ` +
              'The invitation waits for you there: tap Accept to see the members you train and send them plans.',
            button: { label: 'Get CALFIT', url: SITE },
            note: 'Not expecting this? You can ignore this email. Nothing happens until you accept.',
            why: `You got this email because ${gym.name} invited this address to CALFIT.`,
          },
        }]);
      }
    } catch (error) {
      this.logger.error('Could not send a trainer invitation', error instanceof Error ? error.stack : String(error));
    }
  }

  // A2. Default: ACTIVE and INVITED. Sorted by name.
  async list(
    ownerId: string,
    gymId: string,
    query: ListTrainersQuery,
  ): Promise<{ items: TrainerItem[]; nextCursor: string | null }> {
    await this.access.requireOwner(ownerId, gymId);
    const statuses = query.status ? [query.status] : ['ACTIVE' as const, 'INVITED' as const];
    const rows = await this.prisma.gymMember.findMany({
      where: { gymId, role: 'TRAINER', status: { in: statuses } },
      select: TRAINER_SELECT,
    });
    const counts = await this.activeAssignmentCounts(rows.map((r) => r.id));
    const items = rows.map((r) => toTrainerItem(r, counts.get(r.id) ?? 0));
    return pageByName(items, (i) => i.name, (i) => i.trainerId, query.limit, query.cursor);
  }

  // A3. ACTIVE or INVITED -> REMOVED; all of the trainer's member assignments are deleted (D8).
  async remove(ownerId: string, gymId: string, trainerId: string, ip: string | undefined): Promise<void> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    const row = await this.findTrainerRow(gymId, trainerId);
    if (row.status !== 'ACTIVE' && row.status !== 'INVITED') throw trainerNotRemovable();

    await this.prisma.$transaction(async (tx) => {
      const result = await tx.gymMember.updateMany({
        where: { id: row.id, gymId, role: 'TRAINER', status: { in: ['ACTIVE', 'INVITED'] } },
        data: { status: 'REMOVED', removedAt: new Date() },
      });
      if (result.count !== 1) throw trainerNotRemovable();
      const unassigned = await tx.trainerAssignment.deleteMany({ where: { trainerId: row.id } });
      // Their groups stay, waiting for the owner to pick a new trainer.
      await tx.trainerGroup.updateMany({ where: { trainerId: row.id }, data: { trainerId: null } });
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          gymId,
          action: 'trainer.removed',
          entityType: 'gym_member',
          entityId: row.id,
          metadata: { previousStatus: row.status, unassignedMembers: unassigned.count },
          ip: ip ?? null,
        },
      });
    });
  }

  // A4. The invited trainer accepts. Changing the membership is a write, so the gym must be writable (D9):
  // GYM_READ_ONLY or GYM_SUSPENDED, from the same assertWritable() every other write uses.
  async accept(
    userId: string,
    gymId: string,
    ip: string | undefined,
  ): Promise<{ gymId: string; gymName: string; status: 'ACTIVE' }> {
    if (!isUuid(gymId)) throw invitationNotFound();
    const row = await this.prisma.gymMember.findFirst({
      where: { gymId, userId, role: 'TRAINER' },
      select: {
        id: true,
        status: true,
        joinedAt: true,
        gym: { select: { name: true, status: true, subscription: { select: { status: true, trialEndsAt: true } } } },
      },
    });
    if (!row) throw invitationNotFound();
    if (row.status === 'ACTIVE') throw alreadyTrainer();
    if (row.status !== 'INVITED') throw invitationNotFound();
    this.access.assertWritable({
      gymId,
      roles: [],
      gymStatus: row.gym.status,
      subscriptionStatus: row.gym.subscription?.status ?? null,
      trialEndsAt: row.gym.subscription?.trialEndsAt ?? null,
    });

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // Only succeeds while the row is still INVITED, so two taps cannot both win.
      const result = await tx.gymMember.updateMany({
        where: { id: row.id, status: 'INVITED' },
        data: { status: 'ACTIVE', joinedAt: row.joinedAt ?? now, approvedAt: now, removedAt: null },
      });
      if (result.count !== 1) throw alreadyTrainer();
      await tx.auditLog.create({
        data: {
          actorId: userId,
          gymId,
          action: 'trainer.accepted',
          entityType: 'gym_member',
          entityId: row.id,
          metadata: {},
          ip: ip ?? null,
        },
      });
    });
    return { gymId, gymName: row.gym.name, status: 'ACTIVE' };
  }

  // A5. Idempotent: an existing assignment answers created: false and writes nothing.
  async assign(
    ownerId: string,
    gymId: string,
    trainerId: string,
    memberId: string,
    ip: string | undefined,
  ): Promise<AssignResult> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    const trainer = await this.findTrainerRow(gymId, trainerId);
    if (trainer.status !== 'ACTIVE') throw trainerNotActive();
    if (!isUuid(memberId)) throw memberNotFound();
    const member = await this.prisma.gymMember.findFirst({
      where: { id: memberId, gymId, role: 'MEMBER' },
      select: { id: true, status: true },
    });
    if (!member) throw memberNotFound();
    if (member.status !== 'ACTIVE') throw memberNotActive();

    const existing = () =>
      this.prisma.trainerAssignment.findUnique({
        where: { trainerId_memberId: { trainerId: trainer.id, memberId: member.id } },
        select: { createdAt: true },
      });
    const found = await existing();
    if (found) return { trainerId: trainer.id, memberId: member.id, assignedAt: found.createdAt.toISOString(), created: false };

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.trainerAssignment.create({
          data: { gymId, trainerId: trainer.id, memberId: member.id },
          select: { id: true, createdAt: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: ownerId,
            gymId,
            action: 'trainer.member_assigned',
            entityType: 'trainer_assignment',
            entityId: row.id,
            metadata: { trainerId: trainer.id, memberId: member.id },
            ip: ip ?? null,
          },
        });
        return row;
      });
      return { trainerId: trainer.id, memberId: member.id, assignedAt: created.createdAt.toISOString(), created: true };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await existing(); // assigned by a simultaneous request: same answer as an existing one
      if (!raced) throw error;
      return { trainerId: trainer.id, memberId: member.id, assignedAt: raced.createdAt.toISOString(), created: false };
    }
  }

  // A6.
  async unassign(
    ownerId: string,
    gymId: string,
    trainerId: string,
    memberId: string,
    ip: string | undefined,
  ): Promise<void> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    const trainer = await this.findTrainerRow(gymId, trainerId);
    if (!isUuid(memberId)) throw trainerAssignmentNotFound();
    const row = await this.prisma.trainerAssignment.findFirst({
      where: { gymId, trainerId: trainer.id, memberId },
      select: { id: true },
    });
    if (!row) throw trainerAssignmentNotFound();

    await this.prisma.$transaction(async (tx) => {
      const result = await tx.trainerAssignment.deleteMany({ where: { id: row.id } });
      if (result.count !== 1) throw trainerAssignmentNotFound();
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          gymId,
          action: 'trainer.member_unassigned',
          entityType: 'trainer_assignment',
          entityId: row.id,
          metadata: { trainerId: trainer.id, memberId },
          ip: ip ?? null,
        },
      });
    });
  }

  // A7. The owner, for any trainer; a trainer, for themselves only. "me" is the caller's own trainer row (C3).
  // Only ACTIVE members are listed, by name. No phone numbers.
  async assignedMembers(
    userId: string,
    gymId: string,
    trainerIdParam: string,
    query: AssignedMembersQuery,
  ): Promise<{ items: AssignedMember[]; nextCursor: string | null }> {
    const access = await this.access.requireMember(userId, gymId);
    const isOwner = access.roles.includes('OWNER');
    if (!isOwner && !access.roles.includes('TRAINER')) throw gymForbidden();

    let trainerId: string;
    if (trainerIdParam === 'me') {
      const own = await this.prisma.gymMember.findFirst({
        where: { gymId, userId, role: 'TRAINER', status: 'ACTIVE' },
        select: { id: true },
      });
      if (!own) throw trainerNotFound();
      trainerId = own.id;
    } else {
      const row = await this.findTrainerRow(gymId, trainerIdParam);
      if (!isOwner && row.userId !== userId) throw gymForbidden();
      trainerId = row.id;
    }

    const links = await trainerMemberLinks(this.prisma, trainerId);
    const members = await this.prisma.gymMember.findMany({
      where: { id: { in: [...links.keys()] }, gymId, role: 'MEMBER', status: 'ACTIVE' },
      select: { id: true, userId: true, invitedName: true, user: { select: { name: true, username: true, avatarUrl: true } } },
    });
    const items: AssignedMember[] = members.map((m) => {
      const link = links.get(m.id)!;
      return {
        memberId: m.id,
        userId: m.userId,
        name: m.user?.name ?? m.invitedName,
        username: m.user?.username ?? null,
        avatarUrl: m.user?.avatarUrl ?? null,
        assignedAt: link.since.toISOString(),
        direct: link.direct,
        groups: link.groups.sort(),
      };
    });
    return pageByName(items, (i) => i.name, (i) => i.memberId, query.limit, query.cursor);
  }

  // ---------------------------------------------------------------- internals

  private async findTrainerRow(gymId: string, trainerId: string): Promise<{ id: string; status: string; userId: string | null }> {
    if (!isUuid(trainerId)) throw trainerNotFound();
    const row = await this.prisma.gymMember.findFirst({
      where: { id: trainerId, gymId, role: 'TRAINER' },
      select: { id: true, status: true, userId: true },
    });
    if (!row) throw trainerNotFound();
    return row;
  }

  // ACTIVE members per trainer, given one by one or through groups, each counted once.
  private async activeAssignmentCounts(trainerIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (trainerIds.length === 0) return counts;
    const [direct, grouped] = await Promise.all([
      this.prisma.trainerAssignment.findMany({ where: { trainerId: { in: trainerIds } }, select: { trainerId: true, memberId: true } }),
      this.prisma.trainerGroupMember.findMany({ where: { group: { trainerId: { in: trainerIds } } }, select: { memberId: true, group: { select: { trainerId: true } } } }),
    ]);
    const pairs = [...direct.map((d) => [d.trainerId, d.memberId] as const), ...grouped.map((g) => [g.group.trainerId!, g.memberId] as const)];
    const active = new Set((await this.prisma.gymMember.findMany({ where: { id: { in: pairs.map(([, m]) => m) }, status: 'ACTIVE' }, select: { id: true } })).map((a) => a.id));
    const seen = new Set<string>();
    for (const [trainer, member] of pairs) {
      if (!active.has(member) || seen.has(`${trainer}:${member}`)) continue;
      seen.add(`${trainer}:${member}`);
      counts.set(trainer, (counts.get(trainer) ?? 0) + 1);
    }
    return counts;
  }
}
