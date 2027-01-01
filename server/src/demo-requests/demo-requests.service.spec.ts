import type { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { parseWith } from '../common/validation/parse-with.js';
import { demoRequestSchema, normalizePhone } from './demo-requests.schemas.js';
import { DemoRequestsService, PER_IP_PER_HOUR } from './demo-requests.service.js';

const base = { name: ' Rahul  Sharma ', gymName: 'Iron Den', phone: '98765 43210' };

function setup({ fromIp = 0, today = 0, samePhone = 0 } = {}) {
  const counts = [fromIp, today, samePhone];
  let i = 0;
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'd1', ...data }));
  const send = vi.fn(async () => undefined);
  const prisma = {
    demoRequest: { count: vi.fn(async () => counts[i++ % 3]), create },
    user: { findMany: vi.fn(async () => [{ id: 'a1', email: 'admin@example.com' }]) },
  };
  const config = { get: () => 'p'.repeat(64) };
  return { service: new DemoRequestsService(prisma as never, { send } as never, config as never), create, send };
}

describe('demo request form', () => {
  it('cleans the fields and turns Indian numbers into +91 form', () => {
    const dto = parseWith(demoRequestSchema, { ...base, email: ' Rahul@Example.COM ', city: '' });
    expect(dto).toMatchObject({ name: 'Rahul Sharma', phone: '+919876543210', email: 'rahul@example.com' });
    expect(dto.city).toBeUndefined();
    for (const raw of ['9876543210', '+91 98765-43210', '919876543210', '09876543210']) expect(normalizePhone(raw)).toBe('+919876543210');
  });

  it('refuses a bad phone or a missing gym name', () => {
    expect(() => parseWith(demoRequestSchema, { ...base, phone: '12345' })).toThrow();
    expect(() => parseWith(demoRequestSchema, { name: 'Rahul', phone: '9876543210' })).toThrow();
  });

  it('saves the request and emails the admins', async () => {
    const { service, create, send } = setup();
    await expect(service.create(parseWith(demoRequestSchema, base), '1.2.3.4')).resolves.toEqual({ ok: true });
    expect(create).toHaveBeenCalledOnce();
    const saved = create.mock.calls[0]![0].data;
    expect(saved.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(saved.ipHash).not.toContain('1.2.3.4');
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    expect((send.mock.calls[0] as unknown as [{ to: string; subject: string }[]])[0][0]).toMatchObject({ to: 'admin@example.com', subject: 'Demo request: Iron Den (Rahul Sharma)' });
  });

  it('drops bot submissions quietly, and the same phone twice in a day', async () => {
    const bot = setup();
    await expect(bot.service.create(parseWith(demoRequestSchema, { ...base, website: 'http://spam' }), '1.2.3.4')).resolves.toEqual({ ok: true });
    expect(bot.create).not.toHaveBeenCalled();
    const again = setup({ samePhone: 1 });
    await expect(again.service.create(parseWith(demoRequestSchema, base), '1.2.3.4')).resolves.toEqual({ ok: true });
    expect(again.create).not.toHaveBeenCalled();
  });

  it('answers 429 after too many requests from one visitor', async () => {
    const { service, create } = setup({ fromIp: PER_IP_PER_HOUR });
    const status = await service.create(parseWith(demoRequestSchema, base), '1.2.3.4').catch((e: HttpException) => e.getStatus());
    expect(status).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });
});
