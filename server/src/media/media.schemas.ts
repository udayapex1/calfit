import { z } from 'zod';

export const uploadRequestSchema = z.strictObject({ purpose: z.enum(['POST', 'AVATAR', 'GYM', 'CHAT', 'STORY', 'STORY_VIDEO', 'CHAT_VIDEO']) });
export type UploadRequestDto = z.infer<typeof uploadRequestSchema>;

// What Cloudinary answered to the upload. Its signature proves that the photo is there; nothing else in it is trusted.
export const uploadedPhotoSchema = z.strictObject({
  publicId: z.string().min(1).max(200),
  version: z.number().int().positive(),
  signature: z.string().regex(/^[0-9a-f]{40}([0-9a-f]{24})?$/, 'The photo is not valid'),
  // Only for the shape of the frame while the photo loads.
  width: z.number().int().min(1).max(20_000),
  height: z.number().int().min(1).max(20_000),
});
export type UploadedPhoto = z.infer<typeof uploadedPhotoSchema>;
