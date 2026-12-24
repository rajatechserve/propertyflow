import { Injectable, Logger } from '@nestjs/common';
import { NotificationChannel } from '@prisma/client';
import { loadEnv } from '../../config/env';

export interface DeliveryResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
}

/** Thin HTTP adapter for WhatsApp/SMS gateways; falls back to log-only delivery outside production. */
@Injectable()
export class MessageProvider {
  private readonly logger = new Logger(MessageProvider.name);

  async deliver(channel: NotificationChannel, recipient: string, message: string): Promise<DeliveryResult> {
    const env = loadEnv();
    const [url, secret] =
      channel === 'WHATSAPP'
        ? [env.whatsappApiUrl, env.whatsappApiToken]
        : channel === 'SMS'
          ? [env.smsApiUrl, env.smsApiKey]
          : ['', ''];

    if (channel === 'EMAIL' || channel === 'PUSH') {
      return { ok: false, error: `${channel} delivery is not configured` };
    }
    if (!url) {
      if (env.nodeEnv === 'production') return { ok: false, error: `${channel} provider is not configured` };
      this.logger.log(`[${channel}] -> ${recipient}: ${message}`);
      return { ok: true, providerMessageId: `log-${Date.now()}` };
    }
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ to: recipient, message }),
      });
      if (!response.ok) return { ok: false, error: `Provider responded ${response.status}` };
      const body = (await response.json().catch(() => ({}))) as { id?: string; messageId?: string };
      return { ok: true, providerMessageId: body.messageId ?? body.id };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Provider request failed' };
    }
  }
}

export function renderTemplate(template: string, variables: Record<string, string> = {}): string {
  return template.replace(/{{\s*(\w+)\s*}}/g, (_, key: string) => variables[key] ?? '');
}
