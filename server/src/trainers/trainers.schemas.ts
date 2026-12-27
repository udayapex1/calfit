import { z } from 'zod';
import { phoneSchema } from '../auth/validation.js';
import { nameSchema } from '../users/users.schemas.js';

// The same name and phone rules as adding a member. An email, a phone or both: an email invitation is also sent.
export const inviteTrainerSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema.optional(),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')).optional(),
  })
  .refine((v) => !!v.phone || !!v.email, { message: 'Enter an email address or a mobile number', path: ['email'] });
export type InviteTrainerDto = z.infer<typeof inviteTrainerSchema>;

export const TRAINER_LIST_STATUSES = ['ACTIVE', 'INVITED', 'REMOVED'] as const;

const page = {
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(400).optional(),
};

export const listTrainersQuerySchema = z.object({
  status: z.string().trim().toUpperCase().pipe(z.enum(TRAINER_LIST_STATUSES)).optional(),
  ...page,
});
export type ListTrainersQuery = z.infer<typeof listTrainersQuerySchema>;

export const assignedMembersQuerySchema = z.object(page);
export type AssignedMembersQuery = z.infer<typeof assignedMembersQuerySchema>;

// ---------------------------------------------------------------- groups

const groupName = z.string().trim().min(2, 'Name the group').max(40, 'At most 40 characters');
const memberIds = z.array(z.string().uuid()).min(1).max(500).transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]);

export const createGroupSchema = z.strictObject({
  name: groupName,
  trainerId: z.string().uuid().nullable().optional(),
  memberIds: memberIds.optional(),
});
export type CreateGroupDto = z.infer<typeof createGroupSchema>;

export const updateGroupSchema = z
  .strictObject({ name: groupName.optional(), trainerId: z.string().uuid().nullable().optional() })
  .refine((v) => v.name !== undefined || v.trainerId !== undefined, { message: 'Nothing to change' });
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;

export const groupMembersSchema = z.strictObject({ memberIds });
export type GroupMembersDto = z.infer<typeof groupMembersSchema>;
