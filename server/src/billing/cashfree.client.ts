import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';

const API_VERSION = '2025-01-01';
const TIMEOUT_MS = 15_000;
const BASE = { sandbox: 'https://sandbox.cashfree.com/pg', production: 'https://api.cashfree.com/pg' } as const;

export type CashfreeMode = keyof typeof BASE;

export interface CashfreeOrderRequest {
  order_id: string;
  order_amount: number;
  order_currency: 'INR';
  customer_details: { customer_id: string; customer_phone: string; customer_name?: string; customer_email?: string };
  order_meta: { return_url: string; notify_url?: string };
  order_expiry_time: string;
  order_tags?: Record<string, string>;
}

export interface CashfreeOrder {
  cf_order_id?: string | number;
  order_id: string;
  order_amount: number;
  order_currency: string;
  order_status: string; // ACTIVE, PAID, EXPIRED, TERMINATED, TERMINATION_REQUESTED
  payment_session_id?: string;
}

export interface CashfreePayment {
  cf_payment_id: string | number;
  payment_status: string; // SUCCESS, FAILED, PENDING, USER_DROPPED
  payment_amount?: number;
  payment_group?: string;
  payment_message?: string;
  bank_reference?: string | null;
  payment_time?: string;
}

// Cashfree's signature: base64(HMAC-SHA256(timestamp + raw body, client secret)). Compared in constant time.
export function cashfreeSignatureValid(secret: string, rawBody: Buffer, timestamp: string, signature: string): boolean {
  const expected = createHmac('sha256', secret).update(timestamp).update(rawBody).digest();
  let given: Buffer;
  try {
    given = Buffer.from(signature, 'base64');
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const paymentsUnavailable = () =>
  new HttpException(
    { code: 'PAYMENTS_UNAVAILABLE', message: 'Online payment is not available right now. Please try again later.' },
    HttpStatus.SERVICE_UNAVAILABLE,
  );

// Cashfree Payment Gateway over HTTPS. The keys never leave the server; logs hold status codes only.
@Injectable()
export class CashfreeClient {
  private readonly logger = new Logger(CashfreeClient.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  get enabled(): boolean {
    return !!this.config.get('CASHFREE_CLIENT_ID', { infer: true }) && !!this.config.get('CASHFREE_CLIENT_SECRET', { infer: true });
  }

  get mode(): CashfreeMode {
    return this.config.get('CASHFREE_ENV', { infer: true });
  }

  verifySignature(rawBody: Buffer, timestamp: string | undefined, signature: string | undefined): boolean {
    const secret = this.config.get('CASHFREE_CLIENT_SECRET', { infer: true });
    if (!secret || !timestamp || !signature) return false;
    return cashfreeSignatureValid(secret, rawBody, timestamp, signature);
  }

  createOrder(body: CashfreeOrderRequest): Promise<CashfreeOrder> {
    return this.call<CashfreeOrder>('POST', '/orders', body);
  }

  getOrder(orderId: string): Promise<CashfreeOrder> {
    return this.call<CashfreeOrder>('GET', `/orders/${encodeURIComponent(orderId)}`);
  }

  getPayments(orderId: string): Promise<CashfreePayment[]> {
    return this.call<CashfreePayment[]>('GET', `/orders/${encodeURIComponent(orderId)}/payments`);
  }

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    if (!this.enabled) throw paymentsUnavailable();
    let res: Response;
    try {
      res = await fetch(`${BASE[this.mode]}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-api-version': API_VERSION,
          'x-client-id': this.config.get('CASHFREE_CLIENT_ID', { infer: true })!,
          'x-client-secret': this.config.get('CASHFREE_CLIENT_SECRET', { infer: true })!,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      this.logger.warn(`Cashfree ${method} ${path.split('/')[1]}: no answer`);
      throw paymentsUnavailable();
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { code?: string; type?: string };
      this.logger.warn(`Cashfree ${method} ${path.split('/')[1]}: ${res.status} ${err.code ?? err.type ?? ''}`);
      throw paymentsUnavailable();
    }
    return (await res.json()) as T;
  }
}
