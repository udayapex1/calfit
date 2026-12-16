import { describe, expect, it } from 'vitest';
import {
  createGoogleTokenVerifier,
  FakeGoogleTokenVerifier,
  RealGoogleTokenVerifier,
} from './google-token-verifier.js';

const configOf = (values: Record<string, unknown>) =>
  ({ get: (key: string) => values[key] }) as never;

describe('FakeGoogleTokenVerifier', () => {
  const fake = new FakeGoogleTokenVerifier('test');

  it('accepts fake-google:<sub>[:<email>] and namespaces the sub so it can never match a real account', async () => {
    expect(await fake.verify('fake-google:abc123')).toEqual({
      sub: 'fake-abc123',
      email: null,
      name: null,
      picture: null,
    });
    expect(await fake.verify('fake-google:abc:Asha@Example.com')).toMatchObject(
      { sub: 'fake-abc', email: 'asha@example.com' },
    );
  });

  it('rejects anything else', async () => {
    for (const token of [
      '',
      'abc',
      'fake-google:',
      'fake-google:a b',
      'eyJhbGciOiJSUzI1NiJ9.e30.sig',
    ]) {
      expect(await fake.verify(token)).toBeNull();
    }
  });

  it('refuses to work in production', async () => {
    await expect(
      new FakeGoogleTokenVerifier('production').verify('fake-google:abc'),
    ).rejects.toThrow('production');
  });
});

describe('RealGoogleTokenVerifier', () => {
  it('rejects a token that is not a valid Google ID token', async () => {
    const real = new RealGoogleTokenVerifier([
      'client.apps.googleusercontent.com',
    ]);
    expect(await real.verify('not-a-jwt')).toBeNull();
  });
});

describe('createGoogleTokenVerifier', () => {
  it('builds the fake verifier only when asked to', () => {
    expect(
      createGoogleTokenVerifier(
        configOf({ GOOGLE_TOKEN_VERIFIER: 'fake', NODE_ENV: 'test' }),
      ),
    ).toBeInstanceOf(FakeGoogleTokenVerifier);
    expect(
      createGoogleTokenVerifier(
        configOf({
          GOOGLE_TOKEN_VERIFIER: 'google',
          GOOGLE_CLIENT_IDS: ['a.apps.googleusercontent.com'],
        }),
      ),
    ).toBeInstanceOf(RealGoogleTokenVerifier);
  });

  it('fails at startup without client IDs', () => {
    expect(() =>
      createGoogleTokenVerifier(configOf({ GOOGLE_TOKEN_VERIFIER: 'google' })),
    ).toThrow('GOOGLE_CLIENT_IDS');
  });
});
