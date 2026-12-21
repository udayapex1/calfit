import { ALLOWED_TEST_DATABASES, assertScratchDatabase } from './scratch-db-guard.js';

export { ALLOWED_TEST_DATABASES };

// Test-only secrets. They never leave the test process.
export const E2E_JWT_SECRET = 'e2e-jwt-secret-' + 'j'.repeat(32);
export const E2E_ADMIN_API_KEY = 'e2e-admin-key-' + 'a'.repeat(32);
export const E2E_CLOUDINARY_SECRET = 'e2e-cloudinary-secret';
export const E2E_CLOUDINARY_PORT = 55488;
export const E2E_OTP_PEPPER = 'e2e-otp-pepper-' + 'p'.repeat(32);

// Verifies TEST_DATABASE_URL, then points the whole app at it. Variables set here win over .env.
// The limits are tight on purpose, so lockouts and rate limits can be tested in a few requests.
export function configureE2eEnvironment(): string {
  const { url, database } = assertScratchDatabase(process.env.TEST_DATABASE_URL);
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: url,
    JWT_ACCESS_SECRET: E2E_JWT_SECRET,
    JWT_ACCESS_TTL_SECONDS: '900',
    REFRESH_TTL_DAYS: '30',
    // Google sign-in without Google: accepts "fake-google:<sub>" tokens. Refused in production.
    GOOGLE_TOKEN_VERIFIER: 'fake',
    GOOGLE_CLIENT_IDS: '',
    OTP_PEPPER: E2E_OTP_PEPPER,
    OTP_PROVIDER: 'console',
    OTP_DEV_FIXED_CODE: '123456',
    OTP_TTL_SECONDS: '300',
    OTP_MAX_ATTEMPTS: '3',
    OTP_RESEND_COOLDOWN_SECONDS: '0',
    OTP_MAX_SENDS_PER_PHONE_PER_HOUR: '6',
    OTP_MAX_SENDS_PER_IP_PER_HOUR: '500',
    // Fixed so e2e runs never depend on the developer's .env: the console sender never contacts anyone,
    // and the scheduled reminder job never starts during tests.
    WHATSAPP_PROVIDER: 'console',
    FEE_REMINDERS_JOB_ENABLED: 'false',
    STREAK_REMINDERS_JOB_ENABLED: 'false',
    // Blank means unset: e2e runs never push to real devices, even if the developer's .env has a token.
    EXPO_ACCESS_TOKEN: '',
    // Never a real inbox either.
    RESEND_API_KEY: '',
    EMAIL_FROM: '',
    ADMIN_API_KEY: E2E_ADMIN_API_KEY,
    // Never the developer's own Cloudinary account: a stand-in on this computer (test/photos-and-comments.e2e-spec.ts starts it).
    CLOUDINARY_CLOUD_NAME: 'e2e-cloud',
    CLOUDINARY_API_KEY: 'e2e-key',
    CLOUDINARY_API_SECRET: E2E_CLOUDINARY_SECRET,
    CLOUDINARY_API_URL: `http://127.0.0.1:${E2E_CLOUDINARY_PORT}`,
  });
  return database;
}