import type { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PlatformAdminGuard } from './platform-admin.guard.js';

const check = async (role: string | null, signedIn = true) => {
  const prisma = { user: { findUnique: async () => (role === null ? null : { platformRole: role }) } };
  const guard = new PlatformAdminGuard(prisma as never);
  const request = { headers: {}, user: signedIn ? { id: 'u1', sessionId: 's1' } : undefined };
  try {
    return await guard.canActivate({ switchToHttp: () => ({ getRequest: () => request }) } as never);
  } catch (error) {
    return (error as HttpException).getStatus();
  }
};

describe('PlatformAdminGuard', () => {
  it('lets only ADMIN in', async () => {
    expect(await check('ADMIN')).toBe(true);
    expect([await check('NONE'), await check('MODERATOR'), await check(null), await check('ADMIN', false)]).toEqual([403, 403, 403, 403]);
  });
});
