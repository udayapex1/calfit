import { Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { Env } from '../config/env.schema.js';
import type { NotificationType } from '../generated/prisma/client.js';
import type { Letter } from '../email/email-template.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ALERTS, ALERTS_SELECT, canAlert, categoryOf, EMAIL_SWITCH, isQuiet, PUSH_SWITCH, SETTINGS, SETTINGS_SELECT } from './notification-policy.js';
import type { AlertPrefs, Settings } from './notification-policy.js';

// In-app notifications, push through Expo when EXPO_ACCESS_TOKEN is set, and email for some (see EmailService).
//
// Call this only after the primary write has committed. The in-app row is stored first; push then runs in the
// background, so neither a slow nor a failing provider can delay or fail a gym operation. Nothing here throws.
// Logs hold counts only: no tokens, names or message text.

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
export const EXPO_PUSH_TOKEN = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;
const EXPO_BATCH_SIZE = 100; // Expo's limit per request
const EXPO_TIMEOUT_MS = 8_000;
const RECEIPT_AFTER_MS = 15 * 60_000; // when Google and Apple have answered Expo
const RECEIPTS_KEPT = 5_000;
const PUSH_BODY_MAX = 240; // Expo refuses payloads over 4 KB; the app shows the full text

export interface PushTest {
  result: 'SENT' | 'NO_DEVICE' | 'NOT_CONFIGURED' | 'FAILED';
  devices: number;
  error: string | null;
}

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  gymId?: string;
  data?: Record<string, string>;
  // Also sent by email, with the title as its subject. An email has room for what a locked screen must not show.
  email?: Letter;
  image?: string | null; // shown next to the push
  tag?: string; // a newer push with the same tag takes the place of the older one
}

// The notifications row for one item.
export const toNotificationRow = (item: NotificationInput) => ({
  userId: item.userId,
  type: item.type,
  title: item.title,
  body: item.body,
  gymId: item.gymId ?? null,
  ...(item.data ? { data: item.data } : {}),
});

@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pending = new Set<Promise<void>>();
  private readonly tickets = new Map<string, { token: string; at: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly emails: EmailService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }

  // Stores the items in-app, then pushes and emails them in the background. push: false is for things not worth a buzz.
  async dispatch(items: readonly NotificationInput[], { push = true }: { push?: boolean } = {}): Promise<void> {
    if (items.length === 0) return;
    try {
      await this.prisma.notification.createMany({ data: items.map(toNotificationRow) });
    } catch (error) {
      this.logger.error(`Could not store ${items.length} notification(s): ${errorName(error)}`);
      return;
    }
    if (push) this.push(items);
  }

  // Push and email only, for callers that have stored the in-app rows in their own transaction.
  push(items: readonly NotificationInput[]): void {
    if (items.length === 0) return;
    const accessToken = this.config.get('EXPO_ACCESS_TOKEN', { infer: true });
    if (!accessToken) this.logger.debug(`Push is not configured; ${items.length} notification(s) are not pushed`);
    const mail = this.emails.enabled && items.some((item) => item.email);
    if (!accessToken && !mail) return;
    const job: Promise<void> = this.deliver(items, accessToken, mail)
      .catch((error: unknown) => {
        this.logger.warn(`Push or email delivery failed; notifications stay available in-app: ${errorName(error)}`);
      })
      .finally(() => this.pending.delete(job));
    this.pending.add(job);
  }

  // A push to every phone of the person, now, with what Expo and Google answered. For "Send a test notification":
  // NOT_CONFIGURED (no EXPO_ACCESS_TOKEN on the server), NO_DEVICE (the app never registered this account),
  // FAILED with Expo's code (InvalidCredentials: the Firebase key is missing at Expo), or SENT.
  async test(userId: string, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<PushTest> {
    const devices = await this.prisma.deviceToken.findMany({ where: { userId }, select: { token: true, channels: true } });
    const valid = devices.filter((d) => EXPO_PUSH_TOKEN.test(d.token));
    const accessToken = this.config.get('EXPO_ACCESS_TOKEN', { infer: true });
    if (!accessToken) return { result: 'NOT_CONFIGURED', devices: valid.length, error: null };
    if (valid.length === 0) return { result: 'NO_DEVICE', devices: 0, error: null };
    const headers = { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${accessToken}` };
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          valid.map((d) => ({
            to: d.token,
            title: 'Test notification',
            body: 'Notifications work on this phone.',
            priority: 'high',
            sound: 'default',
            ...(d.channels ? { channelId: 'gym' } : {}),
            data: { type: 'TEST' },
          })),
        ),
        signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
      });
      if (!response.ok) return { result: 'FAILED', devices: valid.length, error: `HTTP_${response.status}` };
      const reply: unknown = await response.json().catch(() => null);
      const errors = ticketErrors(reply);
      if (errors.size === valid.length) return { result: 'FAILED', devices: valid.length, error: [...errors.values()][0]! };
      const ids = ((reply as { data?: Array<{ id?: unknown }> } | null)?.data ?? []).flatMap((t) => (typeof t?.id === 'string' ? [t.id] : []));
      // Google's answer reaches Expo a few seconds later, in the receipts.
      for (let attempt = 0; attempt < 4 && ids.length > 0; attempt += 1) {
        await wait(2500);
        const r = await fetch(EXPO_RECEIPTS_URL, { method: 'POST', headers, body: JSON.stringify({ ids }), signal: AbortSignal.timeout(EXPO_TIMEOUT_MS) });
        const receipts = ((await r.json().catch(() => null)) as { data?: Record<string, { status?: string; details?: { error?: string } }> } | null)?.data ?? {};
        const failed = ids.map((id) => receipts[id]).filter((x) => x?.status === 'error');
        if (failed.length > 0 && failed.length === ids.length) return { result: 'FAILED', devices: valid.length, error: failed[0]?.details?.error ?? 'UNKNOWN' };
        if (ids.every((id) => receipts[id])) break;
      }
      return { result: 'SENT', devices: valid.length, error: null };
    } catch (error) {
      return { result: 'FAILED', devices: valid.length, error: errorName(error) };
    }
  }

  // Waits for pushes already started (shutdown and tests).
  async flush(): Promise<void> {
    await Promise.all(this.pending);
  }

  private async deliver(items: readonly NotificationInput[], accessToken: string | undefined, mail: boolean): Promise<void> {
    const userIds = [...new Set(items.map((item) => item.userId))];
    const rows = await this.prisma.notificationSettings.findMany({ where: { userId: { in: userIds } }, select: { userId: true, ...SETTINGS_SELECT, ...ALERTS_SELECT } });
    const settings = new Map<string, Settings & AlertPrefs>(rows.map((row) => [row.userId, row]));
    const of = (item: NotificationInput) => settings.get(item.userId) ?? { ...SETTINGS, ...ALERTS };
    const allows = (item: NotificationInput, key: keyof Settings) => of(item)[key];
    const quiet = new Set(userIds.filter((id) => (settings.get(id) ?? SETTINGS).quietHours));
    await Promise.all([
      accessToken ? this.send(items.filter((item) => allows(item, PUSH_SWITCH[categoryOf(item.type)]) && canAlert(of(item), item)), accessToken, quiet) : undefined,
      mail ? this.email(items.filter((item) => item.email && allows(item, EMAIL_SWITCH[categoryOf(item.type)]))) : undefined,
    ]);
  }

  private async email(items: readonly NotificationInput[]): Promise<void> {
    const people = await this.prisma.user.findMany({
      where: { id: { in: items.map((item) => item.userId) }, status: 'ACTIVE', email: { not: null } },
      select: { id: true, email: true },
    });
    const address = new Map(people.map((p) => [p.id, p.email!]));
    await this.emails.send(
      items.flatMap((item) => {
        const to = address.get(item.userId);
        return to ? [{ userId: item.userId, to, subject: item.title, letter: item.email!, switch: EMAIL_SWITCH[categoryOf(item.type)] }] : [];
      }),
    );
  }

  private async send(items: readonly NotificationInput[], accessToken: string, quietHours: ReadonlySet<string>): Promise<void> {
    if (items.length === 0) return;
    const devices = await this.prisma.deviceToken.findMany({
      where: { userId: { in: [...new Set(items.map((item) => item.userId))] } },
      select: { userId: true, token: true, channels: true },
    });
    const now = new Date();
    const messages = items.flatMap((item) => {
      const category = categoryOf(item.type);
      const quiet = isQuiet(now, quietHours.has(item.userId));
      return devices
        .filter((device) => device.userId === item.userId && EXPO_PUSH_TOKEN.test(device.token))
        .map((device) => ({
          to: device.token,
          title: item.title,
          body: truncate(item.body),
          // Without this, Android holds a message back until the phone wakes up.
          priority: quiet ? ('normal' as const) : ('high' as const),
          ...(quiet ? {} : { sound: 'default' }),
          ...(device.channels ? { channelId: quiet ? 'quiet' : category } : {}),
          ...(item.image ? { richContent: { image: item.image } } : {}),
          ...(item.tag ? { tag: item.tag, collapseId: item.tag } : {}),
          data: { ...item.data, type: item.type },
        }));
    });

    const dead: string[] = [];
    for (let offset = 0; offset < messages.length; offset += EXPO_BATCH_SIZE) {
      const batch = messages.slice(offset, offset + EXPO_BATCH_SIZE);
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
          body: JSON.stringify(batch),
          signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
        });
        if (!response.ok) {
          this.logger.warn(`Expo refused a push batch with HTTP ${response.status}`);
          continue;
        }
        // One ticket per message, in order. HTTP 200 can still carry per-device errors.
        const reply: unknown = await response.json().catch(() => null);
        this.keepTickets(reply, batch.map((m) => m.to));
        const errors = ticketErrors(reply);
        if (errors.size > 0) this.logger.warn(`Expo rejected ${errors.size} of ${batch.length} push message(s): ${codes(errors.values())}`);
        for (const [index, code] of errors) {
          const token = batch[index]?.to;
          if (code === 'DeviceNotRegistered' && token) dead.push(token);
        }
      } catch (error) {
        this.logger.warn(`A push batch failed: ${errorName(error)}`); // the next batch is still tried
      }
    }
    await this.forget(dead);
  }

  // The app was uninstalled or its token replaced: Expo asks senders to stop using these.
  private async forget(tokens: string[]): Promise<void> {
    if (tokens.length > 0) await this.prisma.deviceToken.deleteMany({ where: { token: { in: tokens } } });
  }

  private keepTickets(reply: unknown, tokens: string[]): void {
    const tickets = (reply as { data?: unknown } | null)?.data;
    if (!Array.isArray(tickets)) return;
    tickets.forEach((ticket: { id?: unknown } | null, i) => {
      if (typeof ticket?.id === 'string' && tokens[i] && this.tickets.size < RECEIPTS_KEPT) this.tickets.set(ticket.id, { token: tokens[i], at: Date.now() });
    });
  }

  // A ticket only says that Expo took the message. Whether Google or Apple did, for example with a wrong Firebase key,
  // shows in the receipt some time later. Kept in memory: after a restart the next messages tell the same.
  @Cron('0 */5 * * * *', { name: 'push-receipts', waitForCompletion: true })
  async checkReceipts(now = Date.now()): Promise<void> {
    const due = [...this.tickets].filter(([, t]) => t.at <= now - RECEIPT_AFTER_MS).slice(0, 1000);
    const accessToken = this.config.get('EXPO_ACCESS_TOKEN', { infer: true });
    if (due.length === 0 || !accessToken) return;
    for (const [id] of due) this.tickets.delete(id);
    try {
      const response = await fetch(EXPO_RECEIPTS_URL, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ ids: due.map(([id]) => id) }),
        signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
      });
      const receipts = ((await response.json()) as { data?: Record<string, { status?: string; details?: { error?: string } }> }).data ?? {};
      const failed = due.flatMap(([id, { token }]) => (receipts[id]?.status === 'error' ? [{ token, code: receipts[id].details?.error ?? 'UNKNOWN' }] : []));
      if (failed.length > 0) this.logger.warn(`${failed.length} of ${due.length} push message(s) did not arrive: ${codes(failed.map((f) => f.code))}`);
      await this.forget(failed.filter((f) => f.code === 'DeviceNotRegistered').map((f) => f.token));
    } catch (error) {
      this.logger.warn(`Push receipts could not be read: ${errorName(error)}`);
    }
  }
}

// "DeviceNotRegistered 2, InvalidCredentials 1"
function codes(all: Iterable<string>): string {
  const counts = new Map<string, number>();
  for (const code of all) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].map(([code, n]) => `${code} ${n}`).join(', ');
}

// Message index -> error code, for the tickets that failed.
function ticketErrors(body: unknown): Map<number, string> {
  const errors = new Map<number, string>();
  const tickets = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(tickets)) return errors;
  tickets.forEach((ticket: { status?: unknown; details?: { error?: unknown } } | null, index) => {
    if (ticket?.status !== 'error') return;
    const code = ticket.details?.error;
    errors.set(index, typeof code === 'string' ? code : 'UNKNOWN');
  });
  return errors;
}

function truncate(text: string): string {
  const characters = Array.from(text); // whole code points, so an emoji is never cut in half
  return characters.length <= PUSH_BODY_MAX ? text : `${characters.slice(0, PUSH_BODY_MAX - 1).join('')}…`;
}

// The error's class name only: messages can carry data.
function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}
