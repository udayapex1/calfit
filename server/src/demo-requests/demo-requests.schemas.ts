import { z } from 'zod';

// One line of text: control characters become spaces, runs of spaces collapse.
const line = (min: number, max: number, label: string) =>
  z
    .string(`${label} is required`)
    .transform((v) => v.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(min, `${label} is too short`).max(max, `${label} can be at most ${max} characters`));

const optionalLine = (max: number, label: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max, `${label} can be at most ${max} characters`))
    .optional()
    .transform((v) => (v ? v : undefined));

// "98765 43210", "+91 98765-43210" or "919876543210" -> "+919876543210". Other countries need the + form.
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[\s()-]/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  return digits;
}

// The public "Book a demo" form on the website.
export const demoRequestSchema = z.object({
  name: line(2, 80, 'Name'),
  gymName: line(2, 100, 'Gym name'),
  phone: z
    .string('Phone is required')
    .max(24)
    .transform(normalizePhone)
    .pipe(
      z
        .string()
        .regex(/^\+[1-9]\d{7,14}$/, 'Enter a valid 10-digit mobile number')
        .refine((v) => !v.startsWith('+91') || /^\+91[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number'),
    ),
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : undefined))
    .pipe(z.email('Enter a valid email address').optional()),
  city: optionalLine(80, 'City'),
  members: optionalLine(40, 'Members'),
  message: z
    .string()
    .transform((v) => v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').replace(/\n{3,}/g, '\n\n').trim())
    .pipe(z.string().max(1000, 'Message can be at most 1000 characters'))
    .optional()
    .transform((v) => (v ? v : undefined)),
  source: optionalLine(120, 'Source'),
  // A trap for bots: a field people never see. Anything in it means the request is dropped quietly.
  website: z.string().max(500).optional(),
});
export type DemoRequestDto = z.infer<typeof demoRequestSchema>;

export const listDemoRequestsSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'CLOSED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.uuid().optional(),
});
export type ListDemoRequestsQuery = z.infer<typeof listDemoRequestsSchema>;

export const updateDemoRequestSchema = z
  .strictObject({
    status: z.enum(['NEW', 'CONTACTED', 'CLOSED']).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.status !== undefined || v.note !== undefined, 'Provide status or note');
export type UpdateDemoRequestDto = z.infer<typeof updateDemoRequestSchema>;
