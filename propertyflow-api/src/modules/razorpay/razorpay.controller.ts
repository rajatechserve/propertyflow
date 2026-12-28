import { Body, Controller, Headers, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { BillingService } from './billing.service';
import { CreateInvoiceOrderDto, SubscriptionCheckoutDto, VerifyPaymentDto } from './razorpay.dto';
import { RazorpayService } from './razorpay.service';

@ApiTags('razorpay')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller()
export class RazorpayController {
  constructor(
    private readonly razorpay: RazorpayService,
    private readonly billing: BillingService,
    private readonly org: OrganizationContextService,
  ) {}

  @Post('gateway/razorpay/orders')
  async order(@Body() dto: CreateInvoiceOrderDto, @CurrentUser() user: AuthUser) {
    const { organizationId } = await this.org.resolve(user.id);
    return this.razorpay.createInvoiceOrder(organizationId, dto);
  }

  @Post('gateway/razorpay/verify')
  @HttpCode(200)
  async verify(@Body() dto: VerifyPaymentDto, @CurrentUser() user: AuthUser) {
    const { organizationId } = await this.org.resolve(user.id);
    return this.razorpay.verifyInvoicePayment(organizationId, dto);
  }

  @Public()
  @Post('gateway/razorpay/webhook')
  @HttpCode(200)
  webhook(
    @Req() req: { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature?: string,
    @Headers('x-razorpay-event-id') eventId?: string,
  ) {
    return this.billing.handleWebhook(req.rawBody, signature, eventId);
  }

  @Post('subscriptions/checkout')
  checkout(@Body() dto: SubscriptionCheckoutDto, @CurrentUser() user: AuthUser) {
    return this.billing.checkout(dto, user.id);
  }

  @Post('subscriptions/verify')
  @HttpCode(200)
  verifySubscription(@Body() dto: VerifyPaymentDto, @CurrentUser() user: AuthUser) {
    return this.billing.verify(dto, user.id);
  }

  @Post('subscriptions/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser) {
    return this.billing.cancel(user.id);
  }
}
