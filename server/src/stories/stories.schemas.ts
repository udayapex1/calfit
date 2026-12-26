import { z } from 'zod';
import { uploadedPhotoSchema } from '../media/media.schemas.js';
import { MAX_REPLY_LENGTH } from './stories.constants.js';

// A photo uploaded with purpose STORY, or a video of up to 15 seconds uploaded with purpose STORY_VIDEO.
export const storySchema = z
  .strictObject({
    photo: uploadedPhotoSchema.optional(),
    video: uploadedPhotoSchema.optional(),
    caption: z.string().trim().min(1).max(120).optional(),
  })
  .refine((v) => !!v.photo !== !!v.video, { message: 'Add one photo or one video' });
export type StoryDto = z.infer<typeof storySchema>;

export const replySchema = z.strictObject({ text: z.string().trim().min(1).max(MAX_REPLY_LENGTH) });
