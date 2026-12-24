import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { dec } from '../../common/utils/decimal';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { RazorpayClient } from './razorpay.client';
import { CreateInvoiceOrderDto, VerifyPaymentDto } from './razorpay.dto';

const PROVIDER = 'razorpay';
const toPaise = (amount: { toString(): string }): number => Math.round(Number(amount.toString()) * 100);

@Injectable()
export class RazorpayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: RazorpayClient,
    private readonly payments: PaymentsService,
  ) {}

  /** `tenantId` restricts the invoice to one tenant (portal use). */
  async createInvoiceOrder(organizationId: string, dto: CreateInvoiceOrderDto, tenantId?: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: dto.invoiceId, organizationId, isDeleted: false, ...(tenantId ? { agreement: { tenantId } } : {}) },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    const balance = dec(invoice.rentAmount).minus(dec(invoice.paidAmount));
    if (balance.lte(0)) throw new BadRequestException('Invoice is already paid');
    const amount = dto.amount ? dec(dto.amount) : balance;
    if (amount.gt(balance)) throw new BadRequestException(`Amount exceeds the outstanding balance of ${balance.toFixed(2)}`);

    const order = await this.client.createOrder(toPaise(amount), `inv_${invoice.id}`, {
      invoiceId: invoice.id,
      organizationId,
    });
    const transaction = await this.prisma.paymentGatewayTransaction.create({
      data: {
        organizationId,
        provider: PROVIDER,
        providerOrderId: order.id,
        invoiceId: invoice.id,
        amount: amount.toFixed(2),
        status: 'CREATED',
      },
    });
    return {
      transactionId: transaction.id,
      keyId: this.client.keyId(),
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    };
  }

  async verifyInvoicePayment(organizationId: string, dto: VerifyPaymentDto, tenantId?: string) {
    const transaction = await this.prisma.paymentGatewayTransaction.findFirst({
      where: {
        organizationId,
        provider: PROVIDER,
        providerOrderId: dto.razorpayOrderId,
        ...(tenantId ? { invoice: { agreement: { tenantId } } } : {}),
      },
    });
    if (!transaction) throw new NotFoundException('Order not found');
    if (!this.client.verifyCheckout(dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature)) {
      await this.prisma.paymentGatewayTransaction.updateMany({
        where: { id: transaction.id, status: 'CREATED' },
        data: { status: 'FAILED' },
      });
      throw new ForbiddenException('Invalid payment signature');
    }
    await this.capture(transaction.id, dto.razorpayPaymentId, dto.razorpaySignature);
    return { verified: true };
  }

  /** Idempotent: the CREATED→CAPTURED claim means checkout verify and webhook can race safely. */
  async capture(transactionId: string, paymentId: string, signature?: string): Promise<boolean> {
    const claimed = await this.prisma.paymentGatewayTransaction.updateMany({
      where: { id: transactionId, status: { in: ['CREATED', 'AUTHORIZED', 'FAILED'] } },
      data: { status: 'CAPTURED', providerPaymentId: paymentId, signature },
    });
    if (claimed.count === 0) return false;
    const transaction = await this.prisma.paymentGatewayTransaction.findUniqueOrThrow({ where: { id: transactionId } });
    if (!transaction.invoiceId) return true;
    try {
      await this.payments.record(
        transaction.organizationId,
        {
          invoiceId: transaction.invoiceId,
          amountPaid: dec(transaction.amount).toFixed(2),
          paymentDate: new Date().toISOString().slice(0, 10),
          paymentMode: 'ONLINE',
          referenceNumber: paymentId,
          remarks: 'Razorpay online payment',
        },
        null,
      );
    } catch (error) {
      // Release the claim so a retry or webhook redelivery can settle the payment.
      await this.prisma.paymentGatewayTransaction.update({
        where: { id: transactionId },
        data: { status: 'FAILED' },
      });
      throw error;
    }
    return true;
  }
}
