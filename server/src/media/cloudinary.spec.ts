import { describe, expect, it } from 'vitest';
import { isUploadAnswer, sign } from './cloudinary.js';

describe('Cloudinary signatures', () => {
  it('matches the example in the Cloudinary documentation', () => {
    const params = { timestamp: 1315060510, public_id: 'sample_image', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' };
    expect(sign(params, 'abcd')).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });

  it('accepts the answer of an upload, and nothing changed in it', () => {
    const answer = { publicId: 'calfit/posts/1', version: 12 };
    for (const algorithm of ['sha1', 'sha256'] as const) {
      const signature = sign({ public_id: answer.publicId, version: answer.version }, 'secret', algorithm);
      expect(isUploadAnswer({ ...answer, signature }, 'secret')).toBe(true);
      expect(isUploadAnswer({ ...answer, version: 13, signature }, 'secret')).toBe(false);
      expect(isUploadAnswer({ ...answer, signature }, 'other')).toBe(false);
    }
  });
});
