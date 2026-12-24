import { Injectable } from '@nestjs/common';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { dec, fmt } from '../../common/utils/decimal';
import { today } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';

export interface TrendPoint {
  month: number;
  year: number;
  expected: string;
  collected: string;
}

export interface DashboardSummary {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalTenants: number;
  expectedRent: string;
  collectedRent: string;
  pendingRent: string;
  openMaintenance: number;
  pendingVisitors: number;
  trend: TrendPoint[];
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async summary(query: PeriodQueryDto, actor: string): Promise<DashboardSummary> {
    const { organizationId } = await this.org.resolve(actor);
    const now = today();
    const month = query.month ?? now.getUTCMonth() + 1;
    const year = query.year ?? now.getUTCFullYear();
    const scoped = { isDeleted: false, organizationId };
    const [
      totalProperties,
      totalUnits,
      occupiedUnits,
      totalTenants,
      invoices,
      openMaintenance,
      pendingVisitors,
      trend,
    ] = await Promise.all([
      this.prisma.property.count({ where: scoped }),
      this.prisma.unit.count({ where: scoped }),
      this.prisma.unit.count({ where: { ...scoped, status: 'OCCUPIED' } }),
      this.prisma.tenant.count({ where: scoped }),
      this.prisma.invoice.aggregate({
        where: { ...scoped, month, year },
        _sum: { rentAmount: true, paidAmount: true },
      }),
      this.prisma.maintenanceRequest.count({
        where: { organizationId, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } },
      }),
      this.prisma.visitorEntry.count({ where: { organizationId, status: 'EXPECTED' } }),
      this.trend(organizationId, month, year),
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
      openMaintenance,
      pendingVisitors,
      trend,
    };
  }

  /** Expected vs collected rent for the six months ending at the selected period. */
  private async trend(organizationId: string, month: number, year: number): Promise<TrendPoint[]> {
    const periods = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(Date.UTC(year, month - 1 - (5 - i), 1));
      return { month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
    });
    const sums = await Promise.all(
      periods.map((p) =>
        this.prisma.invoice.aggregate({
          where: { isDeleted: false, organizationId, month: p.month, year: p.year },
          _sum: { rentAmount: true, paidAmount: true },
        }),
      ),
    );
    return periods.map((p, i) => ({
      ...p,
      expected: fmt(dec(sums[i]._sum.rentAmount)),
      collected: fmt(dec(sums[i]._sum.paidAmount)),
    }));
  }
}
