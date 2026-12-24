import { Module } from '@nestjs/common';
import { RazorpayModule } from '../razorpay/razorpay.module';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

@Module({ imports: [RazorpayModule], controllers: [PortalController], providers: [PortalService] })
export class PortalModule {}
