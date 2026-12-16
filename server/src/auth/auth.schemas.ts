import { z } from 'zod';
import { otpCodeSchema, phoneSchema } from './validation.js';

// Body of POST /auth/google: the ID token the app got from Google Sign-In.
export const googleSignInSchema = z.object({
  // A Google ID token is a JWT of roughly 1-2 KB. The signature and claims are checked in the service.
  idToken: z.string().trim().min(1, 'idToken is required').max(4096),
  // The sign-in screen has a Terms + Privacy checkbox; the app sends true on every sign-in.
  acceptedTerms: z
    .boolean()
    .refine((value) => value === true, 'You must accept the Terms and Privacy Policy'),
  device: z
    .object({
      name: z.string().trim().min(1).max(100).optional(),
      platform: z.enum(['ios', 'android', 'web']).optional(),
    })
    .optional(),
});
export type GoogleSignInDto = z.infer<typeof googleSignInSchema>;

// Body of POST /auth/phone/otp/request.
export const requestPhoneOtpSchema = z.object({
  phone: phoneSchema,
});
export type RequestPhoneOtpDto = z.infer<typeof requestPhoneOtpSchema>;

// Body of POST /auth/phone/verify.
export const verifyPhoneSchema = z.object({
  phone: phoneSchema,
  code: otpCodeSchema,
});
export type VerifyPhoneDto = z.infer<typeof verifyPhoneSchema>;
