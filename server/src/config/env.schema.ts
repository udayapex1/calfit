import { z } from 'zod';

const intWithDefault = (def: number, min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).default(def);

// An optional setting left blank in the environment (NAME=) counts as not set.
const blankAsUnset = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional()).optional();

const envObjectSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    // How many proxies sit in front of the app (Render: 1). With 0 the caller's IP is the proxy's, and every
    // user would share one per-IP OTP limit. Never set it higher than the real number: the extra
    // X-Forwarded-For entries come from the caller and could be faked.
    TRUST_PROXY_HOPS: intWithDefault(0, 0, 10),
    // Websites allowed to call the API from a browser (the gym owner dashboard), comma separated, for example
    // "https://dashboard.calfit.co.in,http://localhost:5173". Empty: no website may (the app is not a website).
    WEB_ORIGINS: z
      .string()
      .default('')
      .transform((v) => v.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean))
      .refine((list) => list.every((o) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o)), 'WEB_ORIGINS must be origins like https://dashboard.example.com'),
    DATABASE_URL: z
      .string()
      .min(1, 'DATABASE_URL is required')
      .refine((v) => /^postgres(ql)?:\/\//.test(v), 'DATABASE_URL must start with postgresql://'),

    // --- Authentication ---
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL_SECONDS: intWithDefault(900, 60, 3600),
    REFRESH_TTL_DAYS: intWithDefault(30, 1, 90),

    // --- Google sign-in ---
    // google: real Google ID tokens, checked against GOOGLE_CLIENT_IDS. fake: development and tests only; accepts
    // tokens of the form "fake-google:<sub>[:<email>]" so the app can be used without a Google account.
    GOOGLE_TOKEN_VERIFIER: z.enum(['google', 'fake']).default('google'),
    // Comma-separated OAuth client IDs (Android, iOS, web) whose ID tokens are accepted.
    GOOGLE_CLIENT_IDS: blankAsUnset(
      z
        .string()
        .transform((v) => v.split(',').map((id) => id.trim()).filter((id) => id.length > 0))
        .refine((ids) => ids.length > 0, 'GOOGLE_CLIENT_IDS must list at least one client ID'),
    ),

    // --- OTP (phone verification and guardian consent) ---
    OTP_PEPPER: z.string().min(32, 'OTP_PEPPER must be at least 32 characters'),
    // disabled: no text messages at all (no MSG91 account yet). Adding a phone number and guardian consent are then
    // unavailable, and people under 18 cannot finish their profile until it is switched on.
    OTP_PROVIDER: z.enum(['console', 'msg91', 'disabled']).default('console'),
    MSG91_AUTH_KEY: blankAsUnset(z.string().trim().min(1)),
    MSG91_OTP_TEMPLATE_ID: blankAsUnset(z.string().trim().min(1)),
    OTP_DEV_FIXED_CODE: z
      .string()
      .regex(/^\d{6}$/, 'OTP_DEV_FIXED_CODE must be exactly 6 digits')
      .optional(),
    OTP_TTL_SECONDS: intWithDefault(300, 60, 900),
    OTP_MAX_ATTEMPTS: intWithDefault(5, 1, 10),
    OTP_RESEND_COOLDOWN_SECONDS: intWithDefault(30, 0, 600),
    OTP_MAX_SENDS_PER_PHONE_PER_HOUR: intWithDefault(5, 1, 50),
    OTP_MAX_SENDS_PER_IP_PER_HOUR: intWithDefault(20, 1, 500),

    // --- Pilot admin and push ---
    // Unset: the internal admin routes answer 404.
    ADMIN_API_KEY: blankAsUnset(z.string().min(32, 'ADMIN_API_KEY must be at least 32 characters')),
    // Unset: notifications are stored in-app only and nothing is pushed.
    EXPO_ACCESS_TOKEN: blankAsUnset(z.string().trim().min(1)),

    // --- Photos (Cloudinary) ---
    // All three are needed. Without them everything works except photos: posts are text only.
    CLOUDINARY_CLOUD_NAME: blankAsUnset(z.string().trim().regex(/^[A-Za-z0-9_-]+$/, 'CLOUDINARY_CLOUD_NAME is the name only, not a URL')),
    CLOUDINARY_API_KEY: blankAsUnset(z.string().trim().min(1)),
    CLOUDINARY_API_SECRET: blankAsUnset(z.string().trim().min(1)),
    // Only to point tests at a stand-in.
    CLOUDINARY_API_URL: z.url().default('https://api.cloudinary.com'),
    CLOUDINARY_DELIVERY_URL: z.url().default('https://res.cloudinary.com'),

    // --- Email (Resend) ---
    // The first two are needed. Without them no email is sent.
    RESEND_API_KEY: blankAsUnset(z.string().trim().min(1)),
    EMAIL_FROM: blankAsUnset(z.string().trim().min(3)), // CALFIT <name@domain>, on a domain verified at Resend
    EMAIL_REPLY_TO: blankAsUnset(z.string().trim().min(3)),
    RESEND_API_URL: z.url().default('https://api.resend.com'), // only to point tests at a stand-in
    // This server's own address, for the link that stops emails. Render sets the second one by itself.
    PUBLIC_URL: blankAsUnset(z.string().trim().min(1)),
    RENDER_EXTERNAL_URL: blankAsUnset(z.string().trim().min(1)),

    // --- CALFIT subscription payments (Cashfree) ---
    // Both keys are needed; without them owners cannot pay online (admins can still record payments by hand).
    // Use the Test keys with sandbox. The secret also signs Cashfree's webhooks.
    CASHFREE_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
    CASHFREE_CLIENT_ID: blankAsUnset(z.string().trim().min(1)),
    CASHFREE_CLIENT_SECRET: blankAsUnset(z.string().trim().min(1)),
    // Where Cashfree sends the owner back after paying.
    DASHBOARD_URL: z
      .string()
      .trim()
      .default('https://dashboard.calfit.co.in')
      .transform((v) => v.replace(/\/+$/, ''))
      .refine((v) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v), 'DASHBOARD_URL must be an origin like https://dashboard.example.com'),

    // --- WhatsApp ---
    // disabled: nothing is ever sent. console: development and tests only; logs one masked line instead of sending.
    // Real providers are added here when one is chosen.
    WHATSAPP_PROVIDER: z.enum(['disabled', 'console']).default('disabled'),
    // Turns the scheduled fee reminder job on. Only the exact lowercase words true or false are accepted,
    // because a loose conversion would read the text "false" as true.
    FEE_REMINDERS_JOB_ENABLED: z
      .enum(['true', 'false'], { message: 'FEE_REMINDERS_JOB_ENABLED must be true or false' })
      .default('false')
      .transform((v) => v === 'true'),
    // The evening "your streak ends today" job. The same exact words.
    STREAK_REMINDERS_JOB_ENABLED: z
      .enum(['true', 'false'], { message: 'STREAK_REMINDERS_JOB_ENABLED must be true or false' })
      .default('false')
      .transform((v) => v === 'true'),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.OTP_DEV_FIXED_CODE !== undefined), {
    message: 'OTP_DEV_FIXED_CODE must not be set when NODE_ENV=production',
    path: ['OTP_DEV_FIXED_CODE'],
  });

export const envSchema = envObjectSchema
  .refine((env) => !(env.NODE_ENV === 'production' && env.OTP_PROVIDER === 'console'), {
    message: 'OTP_PROVIDER=console is for development and test only; use msg91, or disabled to run without text messages',
    path: ['OTP_PROVIDER'],
  })
  .refine((env) => env.OTP_PROVIDER !== 'msg91' || !!env.MSG91_AUTH_KEY, {
    message: 'MSG91_AUTH_KEY is required when OTP_PROVIDER=msg91',
    path: ['MSG91_AUTH_KEY'],
  })
  .refine((env) => env.OTP_PROVIDER !== 'msg91' || !!env.MSG91_OTP_TEMPLATE_ID, {
    message: 'MSG91_OTP_TEMPLATE_ID is required when OTP_PROVIDER=msg91',
    path: ['MSG91_OTP_TEMPLATE_ID'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.GOOGLE_TOKEN_VERIFIER === 'fake'), {
    message: 'GOOGLE_TOKEN_VERIFIER=fake is for development and test only',
    path: ['GOOGLE_TOKEN_VERIFIER'],
  })
  .refine((env) => env.GOOGLE_TOKEN_VERIFIER !== 'google' || (env.GOOGLE_CLIENT_IDS?.length ?? 0) > 0, {
    message: 'GOOGLE_CLIENT_IDS is required when GOOGLE_TOKEN_VERIFIER=google',
    path: ['GOOGLE_CLIENT_IDS'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.WHATSAPP_PROVIDER === 'console'), {
    message: 'WHATSAPP_PROVIDER=console is for development only; use disabled or a real WhatsApp provider in production',
    path: ['WHATSAPP_PROVIDER'],
  })
  // Test payments must never make a real gym paid.
  .refine((env) => !(env.NODE_ENV === 'production' && env.CASHFREE_CLIENT_ID && env.CASHFREE_ENV === 'sandbox'), {
    message: 'CASHFREE_ENV=sandbox is for development only; use production keys with CASHFREE_ENV=production',
    path: ['CASHFREE_ENV'],
  })
  .refine((env) => !env.CASHFREE_CLIENT_ID === !env.CASHFREE_CLIENT_SECRET, {
    message: 'Set both CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET, or neither',
    path: ['CASHFREE_CLIENT_SECRET'],
  });

export type Env = z.infer<typeof envSchema>;
