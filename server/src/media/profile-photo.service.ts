import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UploadedPhoto } from './media.schemas.js';
import { MediaService } from './media.service.js';

@Injectable()
export class ProfilePhotoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  // null takes the photo away. The photo before it is deleted either way.
  async set(userId: string, photo: UploadedPhoto | null): Promise<{ avatarUrl: string | null }> {
    const avatarUrl = await this.prisma.$transaction(async (tx) => {
      const [before] = await tx.$queryRaw<Array<{ avatarPublicId: string | null }>>`
        SELECT "avatarPublicId" FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const next = photo ? await this.media.claim(tx, userId, 'AVATAR', photo) : null;
      await tx.user.update({ where: { id: userId }, data: { avatarUrl: next?.url ?? null, avatarPublicId: next?.publicId ?? null } });
      if (before?.avatarPublicId) await this.media.release(tx, [before.avatarPublicId]);
      return next?.url ?? null;
    });
    this.media.cleanSoon();
    return { avatarUrl };
  }
}
