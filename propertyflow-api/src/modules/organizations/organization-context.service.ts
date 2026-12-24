import { ForbiddenException, Injectable } from '@nestjs/common';
import { OrganizationRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface OrganizationScope {
  organizationId: string;
  role: OrganizationRole;
}

/** Resolves the caller's organization on the server; never trusts client-supplied ids. */
@Injectable()
export class OrganizationContextService {
  constructor(private readonly prisma: PrismaService) {}

  /** Management scope: tenant-portal users are rejected so they never reach staff endpoints. */
  async resolve(userId: string): Promise<OrganizationScope> {
    const scope = await this.resolveMember(userId);
    if (scope.role === 'TENANT') throw new ForbiddenException('Tenant accounts cannot use this resource');
    return scope;
  }

  /** Any membership, including tenant-portal users. */
  async resolveMember(userId: string): Promise<OrganizationScope> {
    const membership = await this.prisma.organizationUser.findFirst({
      where: { userId, isDeleted: false, organization: { isDeleted: false } },
      orderBy: { createdAt: 'asc' },
    });
    if (!membership) throw new ForbiddenException('User does not belong to an organization');
    return { organizationId: membership.organizationId, role: membership.role };
  }

  /** Tenant-portal scope: the organization plus the tenant record linked to the user. */
  async resolveTenant(userId: string): Promise<{ organizationId: string; tenantId: string }> {
    const scope = await this.resolveMember(userId);
    if (scope.role !== 'TENANT') throw new ForbiddenException('Tenant account required');
    const tenant = await this.prisma.tenant.findFirst({
      where: { userId, isDeleted: false, organizationId: scope.organizationId },
      select: { id: true },
    });
    if (!tenant) throw new ForbiddenException('No tenant record is linked to this account');
    return { organizationId: scope.organizationId, tenantId: tenant.id };
  }

  /** Rejects creation when the active plan's property/unit cap is reached; no plan means no cap. */
  async assertWithinPlan(organizationId: string, resource: 'property' | 'unit'): Promise<void> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { organizationId, status: { in: ['TRIALING', 'ACTIVE'] } },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    if (!subscription) throw new ForbiddenException('No active subscription');
    const limit = resource === 'property' ? subscription.plan.maxProperties : subscription.plan.maxUnits;
    if (limit === null || limit === undefined) return;
    const used =
      resource === 'property'
        ? await this.prisma.property.count({ where: { organizationId, isDeleted: false } })
        : await this.prisma.unit.count({ where: { organizationId, isDeleted: false } });
    if (used >= limit) {
      throw new ForbiddenException(`Plan limit reached: ${limit} ${resource}s. Upgrade your subscription.`);
    }
  }
}
