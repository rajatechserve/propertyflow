import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { loadEnv } from '../../config/env';

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
}

export function hmacHex(secret: string, payload: string | Buffer): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Minimal Razorpay REST client (orders + signature checks) with no SDK dependency. */
@Injectable()
export class RazorpayClient {
  keyId(): string {
    return this.credentials().keyId;
  }

  async createOrder(amountPaise: number, receipt: string, notes: Record<string, string>): Promise<RazorpayOrder> {
    const { keyId, keySecret } = this.credentials();
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40), notes }),
    });
    if (!response.ok) throw new BadRequestException('Payment gateway rejected the order');
    return (await response.json()) as RazorpayOrder;
  }

  verifyCheckout(orderId: string, paymentId: string, signature: string): boolean {
    const { keySecret } = this.credentials();
    return safeEqualHex(hmacHex(keySecret, `${orderId}|${paymentId}`), signature);
  }

  verifyWebhook(rawBody: Buffer | undefined, signature: string | undefined): boolean {
    const { webhookSecret } = loadEnvSecrets();
    if (!webhookSecret || !rawBody || !signature) return false;
    return safeEqualHex(hmacHex(webhookSecret, rawBody), signature);
  }

  private credentials(): { keyId: string; keySecret: string } {
    const { keyId, keySecret } = loadEnvSecrets();
    if (!keyId || !keySecret) throw new ServiceUnavailableException('Online payments are not configured');
    return { keyId, keySecret };
  }
}

function loadEnvSecrets() {
  const env = loadEnv();
  return { keyId: env.razorpayKeyId, keySecret: env.razorpayKeySecret, webhookSecret: env.razorpayWebhookSecret };
}
