export interface CheckoutOrder {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
}

export interface CheckoutResult {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: () => void) => void };
  }
}

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load the payment checkout'));
    document.body.appendChild(script);
  });
}

/** Opens Razorpay Checkout; resolves with the signed result, or null if the user dismisses it. */
export async function openCheckout(order: CheckoutOrder, name: string, description: string): Promise<CheckoutResult | null> {
  await loadScript();
  return new Promise((resolve, reject) => {
    if (!window.Razorpay) return reject(new Error('Payment checkout is unavailable'));
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name,
      description,
      handler: (r: RazorpayResponse) =>
        resolve({
          razorpayOrderId: r.razorpay_order_id,
          razorpayPaymentId: r.razorpay_payment_id,
          razorpaySignature: r.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.on('payment.failed', () => reject(new Error('Payment failed')));
    checkout.open();
  });
}
