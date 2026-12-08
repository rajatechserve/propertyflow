import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { Page } from '../../common/types';
import { dueDateFor, monthEnd, monthStart, today } from '../../common/utils/dates';
import { dec, fmt, withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { GenerateInvoicesDto, ListInvoicesQueryDto } from './invoices.dto';

const MONEY = ['rentAmount', 'paidAmount'] as const;

export const INVOICE_INCLUDE = {
  agreement: {
    include: {
      tenant: { select: { id: true, firstName: true, lastName: true } },
      property: { select: { id: true, propertyName: true } },
      unit: { select: { id: true, unitNumber: true } },
    },
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceFull = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_INCLUDE }>;

export function presentInvoice(invoice: InvoiceFull): InvoiceFull & { balance: string } {
  const balance = fmt(dec(invoice.rentAmount).minus(dec(invoice.paidAmount)));
  const agreement = withMoney(invoice.agreement, ['monthlyRent', 'securityDeposit']);
  return { ...withMoney(invoice, MONEY), agreement, balance };
}

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListInvoicesQueryDto): Promise<Page<ReturnType<typeof presentInvoice>>> {
    await this.markOverdue();
    const where: Prisma.InvoiceWhereInput = { isDeleted: false };
    if (query.month) where.month = query.month;
    if (query.year) where.year = query.year;
    if (query.status) where.status = query.status;
    if (query.agreementId) where.agreementId = query.agreementId;
    if (query.search) {
      const contains = { contains: query.search, mode: 'insensitive' as const };
      where.agreement = {
        OR: [
          { tenant: { firstName: contains } },
          { tenant: { lastName: contains } },
          { property: { propertyName: contains } },
          { unit: { unitNumber: contains } },
        ],
      };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        include: INVOICE_INCLUDE,
        orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return toPage(items.map(presentInvoice), total, query.page, query.limit);
  }

  async get(id: string): Promise<ReturnType<typeof presentInvoice>> {
    await this.markOverdue();
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, isDeleted: false },
      include: INVOICE_INCLUDE,
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return presentInvoice(invoice);
  }

  /** Idempotent: one invoice per agreement/month/year; full rent for any overlapping month. */
  async generate(
    dto: GenerateInvoicesDto,
    actor: string | null,
  ): Promise<{ month: number; year: number; created: number; skipped: number }> {
    const start = monthStart(dto.year, dto.month);
    const end = monthEnd(dto.year, dto.month);
    const agreements = await this.prisma.agreement.findMany({
      where: {
        isDeleted: false,
        status: 'ACTIVE',
        startDate: { lte: end },
        endDate: { gte: start },
      },
    });
    const result = await this.prisma.invoice.createMany({
      data: agreements.map((a) => ({
        agreementId: a.id,
        month: dto.month,
        year: dto.year,
        rentAmount: a.monthlyRent,
        dueDate: dueDateFor(dto.year, dto.month, a.dueDay),
        createdBy: actor,
        updatedBy: actor,
      })),
      skipDuplicates: true,
    });
    return {
      month: dto.month,
      year: dto.year,
      created: result.count,
      skipped: agreements.length - result.count,
    };
  }

  /** Unpaid invoices past their due date become OVERDUE; partially paid ones stay PARTIAL. */
  async markOverdue(): Promise<number> {
    const result = await this.prisma.invoice.updateMany({
      where: { isDeleted: false, status: 'PENDING', dueDate: { lt: today() } },
      data: { status: 'OVERDUE' },
    });
    return result.count;
  }

  @Cron('0 1 1 * *', { timeZone: 'Asia/Kolkata' })
  async scheduledGeneration(): Promise<void> {
    const now = today();
    const out = await this.generate({ month: now.getUTCMonth() + 1, year: now.getUTCFullYear() }, null);
    this.logger.log(`Monthly invoices generated: ${out.created} created, ${out.skipped} existing`);
  }

  @Cron('30 0 * * *', { timeZone: 'Asia/Kolkata' })
  async scheduledOverdue(): Promise<void> {
    const count = await this.markOverdue();
    this.logger.log(`Marked ${count} invoices overdue`);
  }
}
