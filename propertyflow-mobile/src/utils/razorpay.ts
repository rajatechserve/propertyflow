import RazorpayCheckout from 'react-native-razorpay';
import type { CheckoutOrder } from '../types';

export type CheckoutResult = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

/** Opens native Razorpay Checkout; resolves null when the user cancels. */
export async function openCheckout(order: CheckoutOrder, description: string): Promise<CheckoutResult | null> {
  try {
    const response = await RazorpayCheckout.open({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'PropertyFlow',
      description,
    });
    return {
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
    };
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code === 0 || code === 2) return null; // user dismissed checkout
    throw new Error((error as { description?: string }).description ?? 'Payment failed.');
  }
}
