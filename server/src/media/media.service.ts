import { randomUUID } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { Env } from '../config/env.schema.js';
import type { Prisma } from '../generated/prisma/client.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isUploadAnswer, sign } from './cloudinary.js';
import type { UploadedPhoto } from './media.schemas.js';

type Purpose = 'POST' | 'AVATAR' | 'GYM' | 'CHAT' | 'STORY' | 'STORY_VIDEO' | 'CHAT_VIDEO';
// Short videos: stories and Homies chats. Cloudinary keeps them apart from images.
const VIDEO = new Set<string>(['STORY_VIDEO', 'CHAT_VIDEO']);
const kindOf = (purpose: string) => (VIDEO.has(purpose) ? 'video' : 'image');
type MediaDb = Pick<Prisma.TransactionClient, 'mediaUpload' | 'postMedia'>;

const MAX_UPLOADS_PER_DAY = 60;
const KEEP_UNUSED_MS = 24 * 3_600_000;
const CLAIM_WITHIN_MS = 20 * 3_600_000; // well before the cleanup may take an unused photo away
const CLEAN_BATCH = 100;
const CLOUDINARY_TIMEOUT_MS = 10_000;

// Never larger than needed on a phone. Cloudinary picks the format and quality for each phone (f_auto, q_auto).
// A video plays at most 15 seconds, at phone size, as MP4.
const SHOWN = {
  POST: 'c_limit,w_1080,f_auto,q_auto',
  AVATAR: 'c_fill,g_auto,w_256,h_256,f_auto,q_auto',
  GYM: 'c_limit,w_1280,f_auto,q_auto',
  CHAT: 'c_limit,w_1080,f_auto,q_auto',
  STORY: 'c_limit,w_1080,f_auto,q_auto',
  STORY_VIDEO: 'c_limit,w_720,du_15,q_auto',
  CHAT_VIDEO: 'c_limit,w_720,du_15,q_auto',
} as const;
const FOLDER = { POST: 'posts', AVATAR: 'avatars', GYM: 'gyms', CHAT: 'chats', STORY: 'stories', STORY_VIDEO: 'stories', CHAT_VIDEO: 'chats' } as const;

// Photos go straight from the phone to Cloudinary. This server signs each upload, accepts a photo only with
// Cloudinary's own signed answer, and deletes photos that are no longer used.
@Injectable()
export class MediaService implements OnModuleDestroy {
  private readonly logger = new Logger(MediaService.name);
  private cleaning: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.cleaning;
  }

  // Permission for one upload, for an hour. The id is fixed and cannot be overwritten, so a photo cannot be swapped
  // for another one after it was posted.
  async signUpload(userId: string, purpose: Purpose) {
    const account = this.account();
    const recent = await this.prisma.mediaUpload.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (recent >= MAX_UPLOADS_PER_DAY) throw tooMany('TOO_MANY_PHOTOS', 'You have uploaded many photos today. Please try again tomorrow.');
    const publicId = `calfit/${FOLDER[purpose]}/${randomUUID()}`; // no user id: the link is public
    const video = VIDEO.has(purpose);
    const signed: Record<string, string> = video
      ? { allowed_formats: 'mp4,mov,webm,3gp', overwrite: 'false', public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) }
      : {
          allowed_formats: 'jpg,png,webp',
          overwrite: 'false',
          public_id: publicId,
          timestamp: String(Math.floor(Date.now() / 1000)),
          transformation: 'c_limit,h_1600,w_1600', // stores the re-encoded photo, without the camera's hidden data
        };
    await this.prisma.mediaUpload.create({ data: { publicId, userId, purpose, deleteAt: new Date(Date.now() + KEEP_UNUSED_MS) } });
    return {
      uploadUrl: `${this.config.get('CLOUDINARY_API_URL', { infer: true })}/v1_1/${account.cloud}/${kindOf(purpose)}/upload`,
      fields: { ...signed, api_key: account.key, signature: sign(signed, account.secret) },
    };
  }

  // Takes a photo into use, once. Call it inside the transaction that saves what the photo is for.
  async claim(tx: MediaDb, userId: string, purpose: Purpose, photo: UploadedPhoto): Promise<{ url: string; publicId: string }> {
    const account = this.account();
    const taken = isUploadAnswer(photo, account.secret)
      ? await tx.mediaUpload.updateMany({
          where: { publicId: photo.publicId, userId, purpose, usedAt: null, createdAt: { gte: new Date(Date.now() - CLAIM_WITHIN_MS) } },
          data: { usedAt: new Date(), deleteAt: null },
        })
      : { count: 0 };
    if (taken.count !== 1) throw conflict('PHOTO_NOT_USABLE', 'The photo did not arrive. Please add it again.');
    const base = this.config.get('CLOUDINARY_DELIVERY_URL', { infer: true });
    const ending = VIDEO.has(purpose) ? '.mp4' : '';
    return { publicId: photo.publicId, url: `${base}/${account.cloud}/${kindOf(purpose)}/upload/${SHOWN[purpose]}/v${photo.version}/${photo.publicId}${ending}` };
  }

  // Marks photos for deletion, in the transaction that stops using them.
  async release(tx: Pick<MediaDb, 'mediaUpload'>, publicIds: readonly string[]): Promise<void> {
    if (publicIds.length === 0) return;
    await tx.mediaUpload.updateMany({ where: { publicId: { in: [...publicIds] } }, data: { deleteAt: new Date() } });
  }

  // A photo that is in use until `at`, then deleted: chat photos last 24 hours, an opened one-time photo minutes.
  async expireAt(tx: Pick<MediaDb, 'mediaUpload'>, publicId: string, at: Date): Promise<void> {
    await tx.mediaUpload.updateMany({ where: { publicId }, data: { deleteAt: at } });
  }

  async releasePost(tx: MediaDb, postId: string): Promise<void> {
    const media = await tx.postMedia.findMany({ where: { postId }, select: { publicId: true } });
    await this.release(tx, media.map((m) => m.publicId));
    if (media.length > 0) await tx.postMedia.deleteMany({ where: { postId } });
  }

  // Right after something was released. What fails is tried again by the hourly run.
  cleanSoon(): void {
    this.cleaning ??= this.clean()
      .then(() => undefined)
      .catch((error: unknown) => this.logger.warn(`Photo cleanup failed: ${error instanceof Error ? error.name : 'UnknownError'}`))
      .finally(() => {
        this.cleaning = null;
      });
  }

  @Cron('17 * * * *', { name: 'photo-cleanup', waitForCompletion: true })
  async onSchedule(): Promise<void> {
    this.cleanSoon();
    await this.cleaning;
  }

  // Two instances may do this at once: deleting a photo twice does no harm.
  async clean(): Promise<{ deleted: number; failed: number }> {
    const account = this.accountOrNull();
    if (!account) return { deleted: 0, failed: 0 };
    const due = await this.prisma.mediaUpload.findMany({
      where: { deleteAt: { lte: new Date() } },
      orderBy: { deleteAt: 'asc' },
      take: CLEAN_BATCH,
      select: { publicId: true, purpose: true },
    });
    const gone: string[] = [];
    for (const { publicId, purpose } of due) if (await this.destroy(publicId, kindOf(purpose), account)) gone.push(publicId);
    if (gone.length > 0) await this.prisma.mediaUpload.deleteMany({ where: { publicId: { in: gone } } });
    const failed = due.length - gone.length;
    if (failed > 0) this.logger.warn(`${failed} photo(s) could not be deleted and are tried again`);
    return { deleted: gone.length, failed };
  }

  private async destroy(publicId: string, kind: 'image' | 'video', account: { cloud: string; key: string; secret: string }): Promise<boolean> {
    const signed = { invalidate: 'true', public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
    try {
      const response = await fetch(`${this.config.get('CLOUDINARY_API_URL', { infer: true })}/v1_1/${account.cloud}/${kind}/destroy`, {
        method: 'POST',
        body: new URLSearchParams({ ...signed, api_key: account.key, signature: sign(signed, account.secret) }),
        signal: AbortSignal.timeout(CLOUDINARY_TIMEOUT_MS),
      });
      const body = (await response.json().catch(() => null)) as { result?: unknown } | null;
      return response.ok && (body?.result === 'ok' || body?.result === 'not found'); // never uploaded, or gone already
    } catch {
      return false;
    }
  }

  private accountOrNull() {
    const cloud = this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const key = this.config.get('CLOUDINARY_API_KEY', { infer: true });
    const secret = this.config.get('CLOUDINARY_API_SECRET', { infer: true });
    return cloud && key && secret ? { cloud, key, secret } : null;
  }

  private account() {
    const account = this.accountOrNull();
    if (!account) {
      throw new HttpException({ code: 'PHOTOS_NOT_AVAILABLE', message: 'Photos are not available right now.' }, HttpStatus.SERVICE_UNAVAILABLE);
    }
    return account;
  }
}
