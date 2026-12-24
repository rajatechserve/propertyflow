import { hmacHex, RazorpayClient, safeEqualHex } from './razorpay.client';

describe('RazorpayClient signatures', () => {
  const OLD = process.env;
  beforeEach(() => {
    process.env = {
      ...OLD,
      DATABASE_URL: 'postgres://x',
      JWT_SECRET: 'x'.repeat(32),
      RAZORPAY_KEY_ID: 'rzp_test_key',
      RAZORPAY_KEY_SECRET: 'secret',
      RAZORPAY_WEBHOOK_SECRET: 'whsec',
    };
  });
  afterEach(() => {
    process.env = OLD;
  });

  it('accepts a correct checkout signature and rejects a tampered one', () => {
    const client = new RazorpayClient();
    const signature = hmacHex('secret', 'order_1|pay_1');
    expect(client.verifyCheckout('order_1', 'pay_1', signature)).toBe(true);
    expect(client.verifyCheckout('order_1', 'pay_2', signature)).toBe(false);
  });

  it('verifies webhooks against the raw body and requires a signature', () => {
    const client = new RazorpayClient();
    const body = Buffer.from('{"event":"payment.captured"}');
    expect(client.verifyWebhook(body, hmacHex('whsec', body))).toBe(true);
    expect(client.verifyWebhook(body, undefined)).toBe(false);
    expect(client.verifyWebhook(undefined, 'abc')).toBe(false);
  });

  it('compares hex strings of different lengths safely', () => {
    expect(safeEqualHex('ab', 'abc')).toBe(false);
  });
});
