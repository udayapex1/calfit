import { HttpException, Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PhoneVerificationService } from './phone-verification.service.js';

const PHONE = '+919876543210';

interface UserRow {
  id: string;
  phone: string | null;
  phoneVerifiedAt: Date | null;
}

function setup(
  rows: UserRow[] = [{ id: 'me', phone: null, phoneVerifiedAt: null }],
) {
  const users = rows.map((r) => ({ ...r }));
  const prisma = {
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; phone?: string };
      }) =>
        users.find((u) =>
          where.id !== undefined ? u.id === where.id : u.phone === where.phone,
        ) ?? null,
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; phoneVerifiedAt: null };
          data: Partial<UserRow>;
        }) => {
          const row = users.find(
            (u) => u.id === where.id && u.phoneVerifiedAt === null,
          );
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    },
  };
  const otp = {
    requestOtp: vi.fn(async () => ({
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
    })),
    verifyOtp: vi.fn(
      async (_phone: string, _code: string): Promise<void> => undefined,
    ),
  };
  const links = {
    linkByPhone: vi.fn(async () => ({
      linked: [{ gymId: 'g1', role: 'MEMBER' }],
      conflicts: [],
    })),
  };
  const service = new PhoneVerificationService(
    prisma as never,
    otp as never,
    links as never,
  );
  return { service, prisma, users, otp, links };
}

const failure = async (promise: Promise<unknown>) => {
  const error = (await promise.catch((e: unknown) => e)) as HttpException;
  return {
    status: error.getStatus(),
    code: (error.getResponse() as { code?: string }).code,
  };
};

describe('PhoneVerificationService.requestCode', () => {
  it('sends a code for a free number', async () => {
    const { service, otp } = setup();
    expect(await service.requestCode('me', PHONE, '1.2.3.4')).toEqual({
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
    });
    expect(otp.requestOtp).toHaveBeenCalledWith(PHONE, '1.2.3.4');
  });

  it('refuses a number that belongs to another account, without sending anything', async () => {
    const { service, otp } = setup([
      { id: 'me', phone: null, phoneVerifiedAt: null },
      { id: 'other', phone: PHONE, phoneVerifiedAt: new Date() },
    ]);
    expect(await failure(service.requestCode('me', PHONE, undefined))).toEqual({
      status: 409,
      code: 'PHONE_ALREADY_IN_USE',
    });
    expect(otp.requestOtp).not.toHaveBeenCalled();
  });

  it('refuses once the phone is already verified', async () => {
    const { service, otp } = setup([
      { id: 'me', phone: PHONE, phoneVerifiedAt: new Date() },
    ]);
    expect(
      await failure(service.requestCode('me', '+919999999999', undefined)),
    ).toEqual({
      status: 409,
      code: 'PHONE_ALREADY_VERIFIED',
    });
    expect(otp.requestOtp).not.toHaveBeenCalled();
  });
});

describe('PhoneVerificationService.verify', () => {
  it('checks the code, saves the phone and links invited memberships', async () => {
    const { service, users, otp, links } = setup();
    const result = await service.verify('me', PHONE, '123456', '1.2.3.4');

    expect(otp.verifyOtp).toHaveBeenCalledWith(PHONE, '123456');
    expect(users[0]?.phone).toBe(PHONE);
    expect(users[0]?.phoneVerifiedAt).toBeInstanceOf(Date);
    expect(links.linkByPhone).toHaveBeenCalledWith('me', PHONE, '1.2.3.4');
    expect(result).toEqual({
      phoneVerified: true,
      phoneMasked: '+91******3210',
      linkedGyms: 1,
    });
  });

  it('saves nothing when the code is wrong', async () => {
    const { service, users, otp, links } = setup();
    otp.verifyOtp.mockRejectedValueOnce(new Error('OTP_INVALID'));
    await expect(
      service.verify('me', PHONE, '000000', undefined),
    ).rejects.toThrow('OTP_INVALID');
    expect(users[0]?.phone).toBeNull();
    expect(links.linkByPhone).not.toHaveBeenCalled();
  });

  it('refuses a number owned by another account before consuming the code', async () => {
    const { service, otp } = setup([
      { id: 'me', phone: null, phoneVerifiedAt: null },
      { id: 'other', phone: PHONE, phoneVerifiedAt: new Date() },
    ]);
    expect(
      await failure(service.verify('me', PHONE, '123456', undefined)),
    ).toEqual({ status: 409, code: 'PHONE_ALREADY_IN_USE' });
    expect(otp.verifyOtp).not.toHaveBeenCalled();
  });

  it('answers PHONE_ALREADY_IN_USE when another account claims the number at the same moment', async () => {
    const { service, prisma } = setup();
    prisma.user.updateMany.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), {
        name: 'PrismaClientKnownRequestError',
        code: 'P2002',
      }),
    );
    expect(
      await failure(service.verify('me', PHONE, '123456', undefined)),
    ).toEqual({ status: 409, code: 'PHONE_ALREADY_IN_USE' });
  });

  it('answers PHONE_ALREADY_VERIFIED when a parallel request verified first', async () => {
    const { service, prisma } = setup();
    prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      await failure(service.verify('me', PHONE, '123456', undefined)),
    ).toEqual({ status: 409, code: 'PHONE_ALREADY_VERIFIED' });
  });

  it('still verifies when linking fails, and logs only the masked phone', async () => {
    const { service, users, links } = setup();
    links.linkByPhone.mockRejectedValueOnce(new Error('db down'));
    const logged = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const result = await service.verify('me', PHONE, '123456', undefined);

    expect(result.linkedGyms).toBe(0);
    expect(users[0]?.phoneVerifiedAt).toBeInstanceOf(Date);
    const message = String(logged.mock.calls[0]?.[0]);
    expect(message).toContain('+91******3210');
    expect(message).not.toContain(PHONE);
    logged.mockRestore();
  });
});
