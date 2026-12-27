import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { pageByName } from '../common/name-page.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { conflict } from '../gyms/gym-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { memberNotActive, trainerNotActive, trainerNotFound } from './trainer-errors.js';
import type { CreateGroupDto, GroupMembersDto, UpdateGroupDto } from './trainers.schemas.js';

const MAX_GROUPS = 50;

export const groupNotFound = (): NotFoundException => new NotFoundException({ code: 'GROUP_NOT_FOUND', message: 'This group is not there any more.' });
const groupNameTaken = (): ConflictException => conflict('GROUP_NAME_TAKEN', 'There is already a group with this name.');

export interface GroupItem {
  groupId: string;
  name: string;
  trainer: { trainerId: string; name: string | null; avatarUrl: string | null } | null;
  memberCount: number; // ACTIVE members
  createdAt: string;
}

const GROUP_SELECT = {
  id: true,
  name: true,
  createdAt: true,
  trainer: { select: { id: true, status: true, invitedName: true, user: { select: { name: true, avatarUrl: true } } } },
  members: { where: { member: { status: 'ACTIVE' as const } }, select: { memberId: true } },
} as const;

type GroupRow = {
  id: string;
  name: string;
  createdAt: Date;
  trainer: { id: string; status: string; invitedName: string | null; user: { name: string | null; avatarUrl: string | null } | null } | null;
  members: { memberId: string }[];
};

const toGroup = (g: GroupRow): GroupItem => ({
  groupId: g.id,
  name: g.name,
  trainer: g.trainer ? { trainerId: g.trainer.id, name: g.trainer.user?.name ?? g.trainer.invitedName, avatarUrl: g.trainer.user?.avatarUrl ?? null } : null,
  memberCount: g.members.length,
  createdAt: g.createdAt.toISOString(),
});

// Named groups of members, each with one trainer (docs: Trainers, groups). The owner makes them on the dashboard.
// A trainer's members are those given one by one and everyone in the trainer's groups: see trainerMemberIds.
@Injectable()
export class TrainerGroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
  ) {}

  async list(ownerId: string, gymId: string): Promise<{ items: GroupItem[] }> {
    await this.access.requireOwner(ownerId, gymId);
    const rows = await this.prisma.trainerGroup.findMany({ where: { gymId }, orderBy: { name: 'asc' }, select: GROUP_SELECT });
    return { items: rows.map(toGroup) };
  }

  async create(ownerId: string, gymId: string, dto: CreateGroupDto): Promise<GroupItem> {
    this.access.assertWritable(await this.access.requireOwner(ownerId, gymId));
    if ((await this.prisma.trainerGroup.count({ where: { gymId } })) >= MAX_GROUPS) {
      throw conflict('TOO_MANY_GROUPS', `A gym can have up to ${MAX_GROUPS} groups.`);
    }
    const trainerId = dto.trainerId ? await this.activeTrainer(gymId, dto.trainerId) : null;
    const memberIds = dto.memberIds ? await this.activeMembers(gymId, dto.memberIds) : [];
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const group = await tx.trainerGroup.create({ data: { gymId, name: dto.name, trainerId }, select: { id: true } });
        if (memberIds.length) await tx.trainerGroupMember.createMany({ data: memberIds.map((memberId) => ({ groupId: group.id, memberId })) });
        await tx.auditLog.create({ data: { actorId: ownerId, gymId, action: 'trainer_group.created', entityType: 'trainer_group', entityId: group.id, metadata: { members: memberIds.length, trainer: trainerId !== null } } });
        return group.id;
      });
      return this.one(id);
    } catch (error) {
      if (isUniqueViolation(error)) throw groupNameTaken();
      throw error;
    }
  }

  async update(ownerId: string, gymId: string, groupId: string, dto: UpdateGroupDto): Promise<GroupItem> {
    this.access.assertWritable(await this.access.requireOwner(ownerId, gymId));
    const group = await this.find(gymId, groupId);
    const trainerId = dto.trainerId === undefined ? undefined : dto.trainerId === null ? null : await this.activeTrainer(gymId, dto.trainerId);
    try {
      await this.prisma.trainerGroup.update({ where: { id: group.id }, data: { ...(dto.name !== undefined ? { name: dto.name } : {}), ...(trainerId !== undefined ? { trainerId } : {}) } });
    } catch (error) {
      if (isUniqueViolation(error)) throw groupNameTaken();
      throw error;
    }
    if (trainerId !== undefined) {
      await this.prisma.auditLog.create({ data: { actorId: ownerId, gymId, action: 'trainer_group.trainer_changed', entityType: 'trainer_group', entityId: group.id, metadata: { trainer: trainerId !== null } } });
    }
    return this.one(group.id);
  }

  // The members stay in the gym and keep the plans they have.
  async remove(ownerId: string, gymId: string, groupId: string): Promise<void> {
    this.access.assertWritable(await this.access.requireOwner(ownerId, gymId));
    const group = await this.find(gymId, groupId);
    await this.prisma.$transaction([
      this.prisma.trainerGroup.delete({ where: { id: group.id } }),
      this.prisma.auditLog.create({ data: { actorId: ownerId, gymId, action: 'trainer_group.deleted', entityType: 'trainer_group', entityId: group.id } }),
    ]);
  }

  async members(ownerId: string, gymId: string, groupId: string, query: { limit: number; cursor?: string }) {
    await this.access.requireOwner(ownerId, gymId);
    const group = await this.find(gymId, groupId);
    const rows = await this.prisma.trainerGroupMember.findMany({
      where: { groupId: group.id, member: { status: 'ACTIVE' } },
      select: { createdAt: true, member: { select: { id: true, userId: true, invitedName: true, user: { select: { name: true, username: true, avatarUrl: true } } } } },
    });
    const items = rows.map((r) => ({
      memberId: r.member.id,
      userId: r.member.userId,
      name: r.member.user?.name ?? r.member.invitedName,
      username: r.member.user?.username ?? null,
      avatarUrl: r.member.user?.avatarUrl ?? null,
      addedAt: r.createdAt.toISOString(),
    }));
    return pageByName(items, (i) => i.name, (i) => i.memberId, query.limit, query.cursor);
  }

  async addMembers(ownerId: string, gymId: string, groupId: string, dto: GroupMembersDto): Promise<{ added: number }> {
    this.access.assertWritable(await this.access.requireOwner(ownerId, gymId));
    const group = await this.find(gymId, groupId);
    const ids = await this.activeMembers(gymId, dto.memberIds);
    const added = await this.prisma.trainerGroupMember.createMany({ data: ids.map((memberId) => ({ groupId: group.id, memberId })), skipDuplicates: true });
    return { added: added.count };
  }

  async removeMember(ownerId: string, gymId: string, groupId: string, memberId: string): Promise<void> {
    this.access.assertWritable(await this.access.requireOwner(ownerId, gymId));
    const group = await this.find(gymId, groupId);
    const gone = isUuid(memberId) ? await this.prisma.trainerGroupMember.deleteMany({ where: { groupId: group.id, memberId } }) : { count: 0 };
    if (gone.count === 0) throw new NotFoundException({ code: 'MEMBER_NOT_IN_GROUP', message: 'This member is not in the group.' });
  }

  // ---------------------------------------------------------------- internals

  private async one(id: string): Promise<GroupItem> {
    return toGroup(await this.prisma.trainerGroup.findUniqueOrThrow({ where: { id }, select: GROUP_SELECT }));
  }

  private async find(gymId: string, groupId: string): Promise<{ id: string }> {
    const group = isUuid(groupId) ? await this.prisma.trainerGroup.findFirst({ where: { id: groupId, gymId }, select: { id: true } }) : null;
    if (!group) throw groupNotFound();
    return group;
  }

  private async activeTrainer(gymId: string, trainerId: string): Promise<string> {
    const row = await this.prisma.gymMember.findFirst({ where: { id: trainerId, gymId, role: 'TRAINER' }, select: { id: true, status: true } });
    if (!row) throw trainerNotFound();
    if (row.status !== 'ACTIVE') throw trainerNotActive();
    return row.id;
  }

  // Every id must be an ACTIVE member of this gym, or nothing is added.
  private async activeMembers(gymId: string, ids: string[]): Promise<string[]> {
    const rows = await this.prisma.gymMember.findMany({ where: { id: { in: ids }, gymId, role: 'MEMBER', status: 'ACTIVE' }, select: { id: true } });
    if (rows.length !== ids.length) throw memberNotActive();
    return rows.map((r) => r.id);
  }
}

// The member rows a trainer looks after: given one by one, or in one of the trainer's groups. With when each came.
export async function trainerMemberLinks(
  db: Pick<PrismaService, 'trainerAssignment' | 'trainerGroupMember'>,
  trainerId: string,
): Promise<Map<string, { since: Date; groups: string[]; direct: boolean }>> {
  const [direct, grouped] = await Promise.all([
    db.trainerAssignment.findMany({ where: { trainerId }, select: { memberId: true, createdAt: true } }),
    db.trainerGroupMember.findMany({ where: { group: { trainerId } }, select: { memberId: true, createdAt: true, group: { select: { name: true } } } }),
  ]);
  const links = new Map<string, { since: Date; groups: string[]; direct: boolean }>();
  for (const d of direct) links.set(d.memberId, { since: d.createdAt, groups: [], direct: true });
  for (const g of grouped) {
    const seen = links.get(g.memberId);
    if (seen) {
      seen.groups.push(g.group.name);
      if (g.createdAt < seen.since) seen.since = g.createdAt;
    } else links.set(g.memberId, { since: g.createdAt, groups: [g.group.name], direct: false });
  }
  return links;
}

// True when the trainer looks after this member, one by one or through a group.
export async function looksAfter(
  db: Pick<PrismaService, 'trainerAssignment' | 'trainerGroupMember'>,
  trainerId: string,
  memberId: string,
): Promise<boolean> {
  const [direct, grouped] = await Promise.all([
    db.trainerAssignment.count({ where: { trainerId, memberId } }),
    db.trainerGroupMember.count({ where: { memberId, group: { trainerId } } }),
  ]);
  return direct + grouped > 0;
}
