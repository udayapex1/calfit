import { createHash, timingSafeEqual } from 'node:crypto';

// Cloudinary's signature: the parameters sorted by name, joined like a query string, followed by the secret.
// https://cloudinary.com/documentation/authentication_signatures
export function sign(params: Record<string, string | number>, secret: string, algorithm: 'sha1' | 'sha256' = 'sha1'): string {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash(algorithm).update(text + secret).digest('hex');
}

// The signature in the answer to an upload covers the id and the version. An account can be set to SHA-256.
export function isUploadAnswer(photo: { publicId: string; version: number; signature: string }, secret: string): boolean {
  const expected = sign({ public_id: photo.publicId, version: photo.version }, secret, photo.signature.length === 64 ? 'sha256' : 'sha1');
  return expected.length === photo.signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(photo.signature));
}
