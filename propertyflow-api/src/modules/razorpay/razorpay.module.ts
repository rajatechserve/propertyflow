import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { BillingService } from './billing.service';
import { RazorpayClient } from './razorpay.client';
import { RazorpayController } from './razorpay.controller';
import { RazorpayService } from './razorpay.service';

@Module({
  imports: [PaymentsModule],
  controllers: [RazorpayController],
  providers: [RazorpayClient, RazorpayService, BillingService],
  exports: [RazorpayService],
})
export class RazorpayModule {}
