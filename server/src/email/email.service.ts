import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isUuid } from '../common/uuid.js';
import type { Env } from '../config/env.schema.js';
import { EMAIL_SWITCH } from '../notifications/notification-policy.js';
import { emailHtml, emailText } from './email-template.js';
import type { Letter } from './email-template.js';

const BATCH_SIZE = 100; // Resend's limit per request
const TIMEOUT_MS = 10_000;
const PAUSE_MS = 250;

export type EmailSwitch = (typeof EMAIL_SWITCH)[keyof typeof EMAIL_SWITCH];
const SWITCHES: readonly string[] = Object.values(EMAIL_SWITCH);

export interface Email {
  userId: string | null; // null: someone without an account (an invited trainer), so there is no stop link
  to: string;
  subject: string;
  letter: Letter;
  switch: EmailSwitch; // what "Stop these emails" turns off
}

// Sends through Resend over HTTPS: free hosting blocks the mail ports. Without RESEND_API_KEY and EMAIL_FROM nothing
// is sent. Nothing here throws, and logs hold counts and codes only: no addresses and no text.
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  get enabled(): boolean {
    return !!this.config.get('RESEND_API_KEY', { infer: true }) && !!this.config.get('EMAIL_FROM', { infer: true });
  }

  async send(emails: readonly Email[]): Promise<void> {
    if (!this.enabled || emails.length === 0) return;
    let sent = 0;
    for (let offset = 0; offset < emails.length; offset += BATCH_SIZE) {
      if (offset > 0) await pause();
      const batch = emails.slice(offset, offset + BATCH_SIZE).map((e) => this.message(e));
      const status = await this.post(batch);
      if (status === 200) sent += batch.length;
      else if (status === 422 && batch.length > 1) {
        // One address that Resend does not accept refuses the whole batch.
        for (const one of batch) {
          await pause();
          if ((await this.post([one])) === 200) sent += 1;
        }
      } else if (status === 429) {
        break; // the day's or month's limit is used up, so the rest would fail too
      }
    }
    if (sent < emails.length) this.logger.warn(`${emails.length - sent} of ${emails.length} email(s) were not sent`);
  }

  private message({ userId, to, subject, letter, switch: kind }: Email) {
    const stop = userId ? this.stopUrl(userId, kind) : null;
    const replyTo = this.config.get('EMAIL_REPLY_TO', { infer: true });
    return {
      from: this.config.get('EMAIL_FROM', { infer: true }),
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: subject.replace(/\s+/g, ' ').slice(0, 200),
      html: emailHtml(letter, stop),
      text: emailText(letter, stop),
      ...(stop ? { headers: { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
    };
  }

  private async post(batch: unknown[]): Promise<number> {
    const body = JSON.stringify(batch);
    try {
      const response = await fetch(`${this.config.get('RESEND_API_URL', { infer: true })}/emails/batch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.config.get('RESEND_API_KEY', { infer: true })}`,
          'idempotency-key': createHash('sha256').update(body).digest('hex'),
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return 200;
      const reply = (await response.json().catch(() => null)) as { name?: unknown } | null;
      this.logger.warn(`Resend refused ${batch.length} email(s): HTTP ${response.status} ${typeof reply?.name === 'string' ? reply.name : ''}`);
      return response.status;
    } catch (error) {
      this.logger.warn(`Emails failed: ${error instanceof Error ? error.name : 'UnknownError'}`);
      return 0;
    }
  }

  // ---------------------------------------------------------------- stopping them

  private stopUrl(userId: string, kind: EmailSwitch): string | null {
    const base = this.config.get('PUBLIC_URL', { infer: true }) ?? this.config.get('RENDER_EXTERNAL_URL', { infer: true });
    return base ? `${base.replace(/\/+$/, '')}/api/v1/email/stop/${userId}.${kind}.${this.seal(userId, kind)}` : null;
  }

  // Whose emails of which kind a link stops, or null when it was not made here. Links do not expire.
  readStop(token: string): { userId: string; kind: EmailSwitch } | null {
    const [userId = '', kind = '', seal = '', extra] = token.split('.');
    if (extra !== undefined || !isUuid(userId) || !SWITCHES.includes(kind)) return null;
    const expected = Buffer.from(this.seal(userId, kind));
    const given = Buffer.from(seal);
    return given.length === expected.length && timingSafeEqual(given, expected) ? { userId, kind: kind as EmailSwitch } : null;
  }

  private seal(userId: string, kind: string): string {
    return createHmac('sha256', this.config.get('OTP_PEPPER', { infer: true })).update(`email-stop:${userId}:${kind}`).digest('base64url');
  }
}

const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
