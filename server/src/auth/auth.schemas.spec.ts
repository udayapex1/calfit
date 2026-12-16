import { describe, expect, it } from 'vitest';
import { googleSignInSchema, requestPhoneOtpSchema, verifyPhoneSchema } from './auth.schemas.js';

const valid = { idToken: 'eyJhbGciOiJSUzI1NiJ9.payload.signature', acceptedTerms: true };

describe('googleSignInSchema', () => {
  it('accepts a complete payload with device info', () => {
    const result = googleSignInSchema.safeParse({ ...valid, device: { name: 'Pixel 8', platform: 'android' } });
    expect(result.success).toBe(true);
  });

  it('requires an idToken of sensible size', () => {
    expect(googleSignInSchema.safeParse({ ...valid, idToken: '  ' }).success).toBe(false);
    expect(googleSignInSchema.safeParse({ ...valid, idToken: 'x'.repeat(4097) }).success).toBe(false);
    const { idToken: _omit, ...missing } = valid;
    expect(googleSignInSchema.safeParse(missing).success).toBe(false);
  });

  it('requires acceptedTerms to be true', () => {
    expect(googleSignInSchema.safeParse({ ...valid, acceptedTerms: false }).success).toBe(false);
    const { acceptedTerms: _omit, ...missing } = valid;
    expect(googleSignInSchema.safeParse(missing).success).toBe(false);
  });

  it('rejects an unknown device platform', () => {
    expect(googleSignInSchema.safeParse({ ...valid, device: { platform: 'windows-phone' } }).success).toBe(false);
  });

  it('strips unknown fields', () => {
    const parsed = googleSignInSchema.parse({ ...valid, isAdmin: true });
    expect('isAdmin' in parsed).toBe(false);
  });
});

describe('phone verification schemas', () => {
  it('accepts and trims a valid phone, and rejects an invalid one', () => {
    expect(requestPhoneOtpSchema.parse({ phone: ' +919876543210 ' }).phone).toBe('+919876543210');
    expect(requestPhoneOtpSchema.safeParse({ phone: '9876543210' }).success).toBe(false);
    expect(requestPhoneOtpSchema.safeParse({}).success).toBe(false);
  });

  it('requires a phone and a 6-digit code to verify', () => {
    expect(verifyPhoneSchema.safeParse({ phone: '+919876543210', code: '123456' }).success).toBe(true);
    expect(verifyPhoneSchema.safeParse({ phone: '+919876543210', code: '12345' }).success).toBe(false);
    expect(verifyPhoneSchema.safeParse({ code: '123456' }).success).toBe(false);
  });
});
