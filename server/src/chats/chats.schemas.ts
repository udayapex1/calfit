import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { uploadedPhotoSchema } from '../media/media.schemas.js';

export const directSchema = z.strictObject({ userId: z.string().refine(isUuid, 'userId is not valid') });

// A message is text or a photo, with an optional caption on a photo.
export const sendSchema = z
  .strictObject({
    text: z.string().trim().min(1).max(1000).optional(),
    photo: uploadedPhotoSchema.optional(),
    video: uploadedPhotoSchema.optional(), // up to 15 seconds, Homies chats only
  })
  .refine((v) => !!v.text || !!v.photo || !!v.video, { message: 'Write something or add a photo' })
  .refine((v) => !(v.photo && v.video), { message: 'Send a photo or a video, not both' });
export type SendDto = z.infer<typeof sendSchema>;

export const pageSchema = z.strictObject({
  after: z.string().datetime({ offset: true }).optional(), // newer than this, for polling
  before: z.string().datetime({ offset: true }).optional(), // older than this, for scrolling back
});
export type PageQuery = z.infer<typeof pageSchema>;
