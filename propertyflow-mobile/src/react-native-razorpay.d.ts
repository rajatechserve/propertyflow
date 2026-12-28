declare module 'react-native-razorpay' {
  type RazorpayResponse = {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };

  const RazorpayCheckout: {
    open(options: Record<string, unknown>): Promise<RazorpayResponse>;
  };

  export default RazorpayCheckout;
}
