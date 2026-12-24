import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { Page } from '../../common/types';
import { parseDateOnly, today } from '../../common/utils/dates';
import { dec, fmt, withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import {
  CreateAccountingEntryDto,
  CreateDepositTransactionDto,
  ListAccountingEntriesQueryDto,
  ListDepositsQueryDto,
} from './accounting.dto';

const ENTRY_INCLUDE = { property: { select: { propertyName: true } } } satisfies Prisma.AccountingEntryInclude;
const DEPOSIT_INCLUDE = {
  agreement: {
    select: {
      id: true,
      tenant: { select: { firstName: true, lastName: true } },
      unit: { select: { unitNumber: true } },
    },
  },
} satisfies Prisma.SecurityDepositTransactionInclude;

/** Receipts and adjustments increase the held deposit; deductions and refunds reduce it. */
const SIGN = { RECEIPT: 1, ADJUSTMENT: 1, DEDUCTION: -1, REFUND: -1 } as const;

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async listEntries(query: ListAccountingEntriesQueryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.AccountingEntryWhereInput = { organizationId };
    if (query.type) where.type = query.type;
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.from || query.to) {
      where.entryDate = {
        ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
        ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
      };
    }
    if (query.search) where.description = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.accountingEntry.findMany({
        where,
        include: ENTRY_INCLUDE,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.accountingEntry.count({ where }),
    ]);
    return toPage(
      items.map((e) => withMoney(e, ['amount'])),
      total,
      query.page,
      query.limit,
    );
  }

  async createEntry(dto: CreateAccountingEntryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    if (dto.propertyId) await this.assertProperty(dto.propertyId, organizationId);
    const entry = await this.prisma.accountingEntry.create({
      data: {
        organizationId,
        propertyId: dto.propertyId,
        type: dto.type,
        description: dto.description,
        amount: dto.amount,
        entryDate: parseDateOnly(dto.entryDate),
        referenceType: 'MANUAL',
      },
      include: ENTRY_INCLUDE,
    });
    return withMoney(entry, ['amount']);
  }

  async summary(query: PeriodQueryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const now = today();
    const month = query.month ?? now.getUTCMonth() + 1;
    const year = query.year ?? now.getUTCFullYear();
    const entries = await this.prisma.accountingEntry.findMany({
      where: {
        organizationId,
        type: { in: ['INCOME', 'EXPENSE'] },
        entryDate: { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) },
      },
      include: ENTRY_INCLUDE,
    });
    let income = dec(0);
    let expense = dec(0);
    const byProperty = new Map<string, { propertyName: string; income: Prisma.Decimal; expense: Prisma.Decimal }>();
    for (const e of entries) {
      const key = e.propertyId ?? 'none';
      const row = byProperty.get(key) ?? {
        propertyName: e.property?.propertyName ?? 'Unassigned',
        income: dec(0),
        expense: dec(0),
      };
      if (e.type === 'INCOME') {
        income = income.plus(e.amount);
        row.income = row.income.plus(e.amount);
      } else {
        expense = expense.plus(e.amount);
        row.expense = row.expense.plus(e.amount);
      }
      byProperty.set(key, row);
    }
    return {
      month,
      year,
      income: fmt(income),
      expense: fmt(expense),
      net: fmt(income.minus(expense)),
      byProperty: [...byProperty.entries()].map(([propertyId, r]) => ({
        propertyId: propertyId === 'none' ? null : propertyId,
        propertyName: r.propertyName,
        income: fmt(r.income),
        expense: fmt(r.expense),
      })),
    };
  }

  async listDeposits(
    query: ListDepositsQueryDto,
    actor: string,
  ): Promise<Page<unknown> & { balance: string | null }> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.SecurityDepositTransactionWhereInput = { organizationId };
    if (query.agreementId) where.agreementId = query.agreementId;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.securityDepositTransaction.findMany({
        where,
        include: DEPOSIT_INCLUDE,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.securityDepositTransaction.count({ where }),
    ]);
    const balance = query.agreementId ? fmt(await this.balance(organizationId, query.agreementId)) : null;
    return {
      ...toPage(
        items.map((t) => withMoney(t, ['amount'])),
        total,
        query.page,
        query.limit,
      ),
      balance,
    };
  }

  async createDeposit(dto: CreateDepositTransactionDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const agreement = await this.prisma.agreement.findFirst({
      where: { id: dto.agreementId, organizationId, isDeleted: false },
    });
    if (!agreement) throw new NotFoundException('Agreement not found');
    const date = parseDateOnly(dto.transactionDate);
    const created = await this.prisma.$transaction(async (tx) => {
      // Serialise ledger changes per agreement so a refund can never exceed the held balance.
      await tx.$queryRaw`SELECT id FROM "Agreement" WHERE id = ${dto.agreementId}::uuid FOR UPDATE`;
      if (SIGN[dto.type] < 0) {
        const held = await this.balance(organizationId, dto.agreementId, tx);
        if (dec(dto.amount).gt(held)) {
          throw new BadRequestException(`Amount exceeds the deposit balance of ${fmt(held)}`);
        }
      }
      const row = await tx.securityDepositTransaction.create({
        data: {
          organizationId,
          agreementId: dto.agreementId,
          type: dto.type,
          amount: dto.amount,
          transactionDate: date,
          description: dto.description,
        },
        include: DEPOSIT_INCLUDE,
      });
      // A deduction is rent/damage income retained by the owner.
      if (dto.type === 'DEDUCTION') {
        await tx.accountingEntry.create({
          data: {
            organizationId,
            propertyId: agreement.propertyId,
            type: 'INCOME',
            description: dto.description ?? 'Security deposit deduction',
            amount: dto.amount,
            entryDate: date,
            referenceType: 'SecurityDepositTransaction',
            referenceId: row.id,
          },
        });
      }
      return row;
    });
    return withMoney(created, ['amount']);
  }

  private async balance(
    organizationId: string,
    agreementId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<Prisma.Decimal> {
    const groups = await db.securityDepositTransaction.groupBy({
      by: ['type'],
      where: { organizationId, agreementId },
      _sum: { amount: true },
    });
    return groups.reduce((total, g) => total.plus(dec(g._sum.amount).times(SIGN[g.type])), dec(0));
  }

  private async assertProperty(propertyId: string, organizationId: string): Promise<void> {
    const count = await this.prisma.property.count({ where: { id: propertyId, organizationId, isDeleted: false } });
    if (!count) throw new NotFoundException('Property not found');
  }
}
