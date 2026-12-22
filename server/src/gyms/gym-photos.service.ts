import { Injectable, NotFoundException } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { UploadedPhoto } from '../media/media.schemas.js';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GymAccessService } from './gym-access.service.js';
import { conflict } from './gym-errors.js';
import { MAX_GYM_PHOTOS } from './gym.constants.js';

export interface GymPhotoView {
  photoId: string;
  url: string;
  width: number | null;
  height: number | null;
}

export const GYM_PHOTO_SELECT = { id: true, url: true, width: true, height: true } as const;
export const GYM_PHOTO_ORDER: Prisma.GymPhotoOrderByWithRelationInput[] = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];
export const gymPhotoView = (p: { id: string; url: string; width: number | null; height: number | null }): GymPhotoView => ({
  photoId: p.id,
  url: p.url,
  width: p.width,
  height: p.height,
});

const photoNotFound = (): NotFoundException => new NotFoundException({ code: 'GYM_PHOTO_NOT_FOUND', message: 'Photo not found.' });

// Photos of the gym, added by owners. The first one is the cover. Members see them in the gym's details, and people
// see them before they ask to join.
@Injectable()
export class GymPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly media: MediaService,
  ) {}

  async add(ownerId: string, gymId: string, photo: UploadedPhoto, ip: string | undefined): Promise<{ items: GymPhotoView[] }> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    await this.prisma.$transaction(async (tx) => {
      // One at a time per gym, so two uploads at once cannot pass the limit.
      await tx.$queryRaw`SELECT "id" FROM "gyms" WHERE "id" = ${gymId}::uuid FOR UPDATE`;
      const count = await tx.gymPhoto.count({ where: { gymId } });
      if (count >= MAX_GYM_PHOTOS) throw conflict('TOO_MANY_GYM_PHOTOS', `A gym can have up to ${MAX_GYM_PHOTOS} photos. Remove one first.`);
      const last = await tx.gymPhoto.findFirst({ where: { gymId }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
      const claimed = await this.media.claim(tx, ownerId, 'GYM', photo);
      const row = await tx.gymPhoto.create({
        data: { gymId, url: claimed.url, publicId: claimed.publicId, width: photo.width, height: photo.height, sortOrder: (last?.sortOrder ?? -1) + 1 },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: { actorId: ownerId, gymId, action: 'gym.photo_added', entityType: 'gym_photo', entityId: row.id, ip: ip ?? null },
      });
    });
    return this.list(gymId);
  }

  async remove(ownerId: string, gymId: string, photoId: string, ip: string | undefined): Promise<{ items: GymPhotoView[] }> {
    const access = await this.access.requireOwner(ownerId, gymId);
    this.access.assertWritable(access);
    if (!isUuid(photoId)) throw photoNotFound();
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.gymPhoto.findFirst({ where: { id: photoId, gymId }, select: { id: true, publicId: true } });
      if (!row) throw photoNotFound();
      await tx.gymPhoto.delete({ where: { id: row.id } });
      if (row.publicId) await this.media.release(tx, [row.publicId]);
      await tx.auditLog.create({
        data: { actorId: ownerId, gymId, action: 'gym.photo_removed', entityType: 'gym_photo', entityId: row.id, ip: ip ?? null },
      });
    });
    this.media.cleanSoon();
    return this.list(gymId);
  }

  async list(gymId: string): Promise<{ items: GymPhotoView[] }> {
    const rows = await this.prisma.gymPhoto.findMany({ where: { gymId }, orderBy: GYM_PHOTO_ORDER, select: GYM_PHOTO_SELECT });
    return { items: rows.map(gymPhotoView) };
  }
}
