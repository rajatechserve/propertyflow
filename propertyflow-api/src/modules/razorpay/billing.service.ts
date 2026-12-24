import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dec } from '../../common/utils/decimal';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { RazorpayClient } from './razorpay.client';
import { RazorpayService } from './razorpay.service';
import { SubscriptionCheckoutDto, VerifyPaymentDto } from './razorpay.dto';

interface WebhookEvent {
  event: string;
  payload?: { payment?: { entity?: { id: string; order_id?: string } } };
}

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
    private readonly client: RazorpayClient,
    private readonly razorpay: RazorpayService,
  ) {}

  async checkout(dto: SubscriptionCheckoutDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const plan = await this.prisma.subscriptionPlan.findFirst({ where: { id: dto.planId, isActive: true } });
    if (!plan) throw new NotFoundException('Plan not found');
    const subscription = await this.prisma.subscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
    if (!subscription) throw new NotFoundException('No subscription found');
    const amount = dec(plan.monthlyPrice);
    if (amount.lte(0)) throw new BadRequestException('This plan does not require payment');

    const order = await this.client.createOrder(Math.round(Number(amount.toString()) * 100), `sub_${subscription.id}`, {
      organizationId,
      planId: plan.id,
    });
    const payment = await this.prisma.subscriptionPayment.create({
      data: {
        organizationId,
        subscriptionId: subscription.id,
        amount: amount.toFixed(2),
        currency: order.currency,
        status: 'CREATED',
        gatewayReference: order.id,
      },
    });
    // The target plan is carried in the order notes; activation re-reads it from the gateway-created payment row.
    await this.prisma.paymentGatewayTransaction.create({
      data: {
        organizationId,
        provider: 'razorpay-subscription',
        providerOrderId: order.id,
        amount: amount.toFixed(2),
        metadata: { planId: plan.id, subscriptionPaymentId: payment.id },
      },
    });
    return {
      paymentId: payment.id,
      keyId: this.client.keyId(),
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    };
  }

  async verify(dto: VerifyPaymentDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    if (!this.client.verifyCheckout(dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature)) {
      throw new ForbiddenException('Invalid payment signature');
    }
    await this.activate(organizationId, dto.razorpayOrderId, dto.razorpayPaymentId);
    return { verified: true };
  }

  async cancel(actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const subscription = await this.prisma.subscription.findFirst({
      where: { organizationId, status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] } },
      orderBy: { createdAt: 'desc' },
    });
    if (!subscription) throw new NotFoundException('No active subscription');
    return this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: 'CANCELED', canceledAt: new Date() },
    });
  }

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined, eventId: string | undefined) {
    if (!this.client.verifyWebhook(rawBody, signature)) throw new ForbiddenException('Invalid webhook signature');
    const event = JSON.parse((rawBody as Buffer).toString('utf8')) as WebhookEvent;
    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id || !['payment.captured', 'order.paid'].includes(event.event)) return { received: true };

    const transaction = await this.prisma.paymentGatewayTransaction.findFirst({
      where: { providerOrderId: payment.order_id },
    });
    if (!transaction) return { received: true };

    if (eventId) {
      try {
        await this.prisma.paymentWebhook.create({
          data: {
            organizationId: transaction.organizationId,
            provider: 'razorpay',
            eventType: event.event,
            providerEventId: eventId,
            payload: event as unknown as Prisma.InputJsonValue,
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          return { received: true, duplicate: true };
        }
        throw error;
      }
    }
    if (transaction.provider === 'razorpay-subscription') {
      await this.activate(transaction.organizationId, payment.order_id, payment.id);
    } else {
      await this.razorpay.capture(transaction.id, payment.id);
    }
    if (eventId) {
      await this.prisma.paymentWebhook.updateMany({
        where: { provider: 'razorpay', providerEventId: eventId },
        data: { processedAt: new Date() },
      });
    }
    return { received: true };
  }

  /** Idempotent: only a CREATED subscription payment can move to SUCCESS. */
  private async activate(organizationId: string, orderId: string, paymentId: string): Promise<void> {
    const gateway = await this.prisma.paymentGatewayTransaction.findFirst({
      where: { organizationId, provider: 'razorpay-subscription', providerOrderId: orderId },
    });
    if (!gateway) throw new NotFoundException('Order not found');
    const meta = gateway.metadata as { planId: string; subscriptionPaymentId: string };
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.subscriptionPayment.updateMany({
        where: { id: meta.subscriptionPaymentId, organizationId, status: 'CREATED' },
        data: { status: 'SUCCESS', paidAt: new Date() },
      });
      if (claimed.count === 0) return;
      const renewsAt = new Date();
      renewsAt.setMonth(renewsAt.getMonth() + 1);
      const payment = await tx.subscriptionPayment.findUniqueOrThrow({ where: { id: meta.subscriptionPaymentId } });
      await tx.subscription.update({
        where: { id: payment.subscriptionId },
        data: { planId: meta.planId, status: 'ACTIVE', renewsAt, trialEndsAt: null, canceledAt: null },
      });
      await tx.paymentGatewayTransaction.update({
        where: { id: gateway.id },
        data: { status: 'CAPTURED', providerPaymentId: paymentId },
      });
    });
  }
}
