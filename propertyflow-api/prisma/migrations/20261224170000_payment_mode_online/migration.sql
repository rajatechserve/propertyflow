-- Online (gateway) payments, e.g. Razorpay.
ALTER TYPE "PaymentMode" ADD VALUE IF NOT EXISTS 'ONLINE';
