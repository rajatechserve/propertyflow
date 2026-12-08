import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Page } from '../../common/types';
import { parseDateOnly } from '../../common/utils/dates';
import { dec, withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { INVOICE_INCLUDE, presentInvoice } from '../invoices/invoices.service';
import { CreatePaymentDto, ListPaymentsQueryDto } from './payments.dto';

const INCLUDE = { invoice: { include: INVOICE_INCLUDE } } satisfies Prisma.PaymentInclude;
type PaymentFull = Prisma.PaymentGetPayload<{ include: typeof INCLUDE }>;

function present(payment: PaymentFull) {
  return { ...withMoney(payment, ['amountPaid']), invoice: presentInvoice(payment.invoice) };
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListPaymentsQueryDto): Promise<Page<ReturnType<typeof present>>> {
    const where: Prisma.PaymentWhereInput = { isDeleted: false };
    if (query.invoiceId) where.invoiceId = query.invoiceId;
    if (query.search) {
      const contains = { contains: query.search, mode: 'insensitive' as const };
      where.OR = [
        { referenceNumber: contains },
        { invoice: { agreement: { tenant: { firstName: contains } } } },
        { invoice: { agreement: { tenant: { lastName: contains } } } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return toPage(items.map(present), total, query.page, query.limit);
  }

  async get(id: string): Promise<ReturnType<typeof present>> {
    const payment = await this.prisma.payment.findFirst({
      where: { id, isDeleted: false },
      include: INCLUDE,
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return present(payment);
  }

  /** Locks the invoice row so concurrent payments cannot overpay it. */
  async create(dto: CreatePaymentDto, actor: string): Promise<ReturnType<typeof present>> {
    const id = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${dto.invoiceId}::uuid FOR UPDATE`;
      const invoice = await tx.invoice.findFirst({ where: { id: dto.invoiceId, isDeleted: false } });
      if (!invoice) throw new NotFoundException('Invoice not found');

      const amount = dec(dto.amountPaid);
      const balance = dec(invoice.rentAmount).minus(dec(invoice.paidAmount));
      if (amount.gt(balance)) {
        throw new BadRequestException(`Payment exceeds the outstanding balance of ${balance.toFixed(2)}`);
      }
      const paid = dec(invoice.paidAmount).plus(amount);
      const payment = await tx.payment.create({
        data: {
          invoiceId: dto.invoiceId,
          amountPaid: dto.amountPaid,
          paymentDate: parseDateOnly(dto.paymentDate),
          paymentMode: dto.paymentMode,
          referenceNumber: dto.referenceNumber,
          remarks: dto.remarks,
          createdBy: actor,
          updatedBy: actor,
        },
      });
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: paid,
          status: paid.gte(dec(invoice.rentAmount)) ? 'PAID' : 'PARTIAL',
          updatedBy: actor,
        },
      });
      return payment.id;
    });
    return this.get(id);
  }
}
