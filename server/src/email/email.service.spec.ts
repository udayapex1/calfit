import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailService } from './email.service.js';
import type { Email } from './email.service.js';

const USER = '5f0c9d52-6a3e-4c1b-9a51-0d8c1f1f2a11';
const ENV = { RESEND_API_KEY: 're_secret', EMAIL_FROM: 'CALFIT <no@x.in>', EMAIL_REPLY_TO: 'help@x.in', RESEND_API_URL: 'https://resend.test', OTP_PEPPER: 'p'.repeat(32), PUBLIC_URL: 'https://api.x.in/' };
const make = (env: Partial<typeof ENV> = ENV) => new EmailService({ get: (key: keyof typeof ENV) => env[key] } as never);
const email = (over: Partial<Email> = {}): Email => ({ userId: USER, to: 'a@x.in', subject: 'Hi', letter: { look: 'due', from: 'Gym', title: 'Hi', text: 'One\n\nTwo' }, switch: 'emailFees', ...over });

let batches: Array<Array<Record<string, unknown>>>;
let logs: unknown[][];
const reply = (status: (batch: Array<Record<string, unknown>>) => number) => {
  batches = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => {
    const batch = JSON.parse(init.body) as Array<Record<string, unknown>>;
    batches.push(batch);
    return Response.json({}, { status: status(batch) });
  }));
};
beforeEach(() => {
  logs = [];
  vi.spyOn(Logger.prototype, 'warn').mockImplementation((...args: unknown[]) => void logs.push(args));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('EmailService', () => {
  it('sends nothing until it is set up', async () => {
    reply(() => 200);
    await make({}).send([email()]);
    expect(batches).toEqual([]);
  });

  it('escapes what people wrote and links to a working way out', async () => {
    reply(() => 200);
    const service = make();
    await service.send([email({ subject: 'A <b>\nnotice', letter: { look: 'notice', from: '<b>Gym', title: 'A <b>', text: '<script>x</script>', rows: [['<b>k', '<b>v']], people: [{ name: '<b>', did: '<b>did' }], note: '<b>n' } })]);
    const [message] = batches[0]!;
    expect(message).toMatchObject({ from: 'CALFIT <no@x.in>', to: ['a@x.in'], reply_to: 'help@x.in', subject: 'A <b> notice' });
    expect(message!.html).not.toMatch(/<script>|A <b>|<b>(Gym|k|v|did|n)|<b><b>/);
    expect(message!.html).toContain('https://calfit.callora.co.in/email/notice.png');
    for (const part of ['<b>Gym', '<script>x</script>', '<b>k: <b>v', '<b> <b>did', '<b>n']) expect(message!.text).toContain(part);
    const url = /<(.*)>/.exec((message!.headers as Record<string, string>)['List-Unsubscribe']!)![1]!;
    expect(url).toMatch(/^https:\/\/api\.x\.in\/api\/v1\/email\/stop\//);
    const token = url.split('/').at(-1)!;
    expect(service.readStop(token)).toEqual({ userId: USER, kind: 'emailFees' });
    for (const bad of [token.replace('emailFees', 'emailGym'), `${token}x`, `${token}.x`, 'x', '']) expect(service.readStop(bad)).toBeNull();
  });

  it('does not let one bad address stop the others, gives up at the limit, and logs no addresses', async () => {
    reply((batch) => (batch.some((m) => (m.to as string[])[0] === 'bad') ? 422 : 200));
    await make().send([email(), email({ to: 'bad' }), email({ to: 'c@x.in' })]);
    expect(batches.map((b) => b.length)).toEqual([3, 1, 1, 1]);
    reply(() => 429);
    await make().send(Array.from({ length: 150 }, () => email()));
    expect(batches).toHaveLength(1);
    expect(JSON.stringify(logs)).toContain('1 of 3 email(s) were not sent');
    expect(JSON.stringify(logs)).not.toMatch(/x\.in|re_secret/);
  });
});
