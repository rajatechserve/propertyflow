import { Injectable, NotFoundException } from '@nestjs/common';
import { withMoney } from '../../common/utils/decimal';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from './organization-context.service';

const PLAN_MONEY = ['monthlyPrice', 'annualPrice'] as const;

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: OrganizationContextService,
  ) {}

  async current(userId: string) {
    const scope = await this.context.resolve(userId);
    const organization = await this.prisma.organization.findFirst({
      where: { id: scope.organizationId, isDeleted: false },
      select: { id: true, name: true, slug: true, settings: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return { ...organization, role: scope.role };
  }

  async plans() {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPrice: 'asc' },
    });
    return plans.map((p) => withMoney(p, PLAN_MONEY));
  }

  async subscription(userId: string) {
    const scope = await this.context.resolve(userId);
    const subscription = await this.prisma.subscription.findFirst({
      where: { organizationId: scope.organizationId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    if (!subscription) throw new NotFoundException('No subscription found');
    const [properties, units] = await this.prisma.$transaction([
      this.prisma.property.count({
        where: { organizationId: scope.organizationId, isDeleted: false },
      }),
      this.prisma.unit.count({ where: { organizationId: scope.organizationId, isDeleted: false } }),
    ]);
    return {
      ...subscription,
      plan: withMoney(subscription.plan, PLAN_MONEY),
      usage: { properties, units },
    };
  }
}
