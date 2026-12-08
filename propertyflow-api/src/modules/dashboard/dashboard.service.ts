import { Injectable } from '@nestjs/common';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { dec, fmt } from '../../common/utils/decimal';
import { today } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';

export interface DashboardSummary {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalTenants: number;
  expectedRent: string;
  collectedRent: string;
  pendingRent: string;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(query: PeriodQueryDto): Promise<DashboardSummary> {
    const now = today();
    const month = query.month ?? now.getUTCMonth() + 1;
    const year = query.year ?? now.getUTCFullYear();
    const [totalProperties, totalUnits, occupiedUnits, totalTenants, invoices] = await Promise.all([
      this.prisma.property.count({ where: { isDeleted: false } }),
      this.prisma.unit.count({ where: { isDeleted: false } }),
      this.prisma.unit.count({ where: { isDeleted: false, status: 'OCCUPIED' } }),
      this.prisma.tenant.count({ where: { isDeleted: false } }),
      this.prisma.invoice.aggregate({
        where: { isDeleted: false, month, year },
        _sum: { rentAmount: true, paidAmount: true },
      }),
    ]);
    const expected = dec(invoices._sum.rentAmount);
    const collected = dec(invoices._sum.paidAmount);
    return {
      totalProperties,
      totalUnits,
      occupiedUnits,
      vacantUnits: totalUnits - occupiedUnits,
      totalTenants,
      expectedRent: fmt(expected),
      collectedRent: fmt(collected),
      pendingRent: fmt(expected.minus(collected)),
    };
  }
}
