import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Tenant } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Page } from '../../common/types';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreateTenantDto, UpdateTenantDto } from './tenants.dto';

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async list(query: PaginationQueryDto, actor: string): Promise<Page<Tenant>> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.TenantWhereInput = { isDeleted: false, organizationId };
    if (query.search) {
      const contains = { contains: query.search, mode: 'insensitive' as const };
      where.OR = [
        { firstName: contains },
        { lastName: contains },
        { mobileNumber: contains },
        { email: contains },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.tenant.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async get(id: string, actor: string): Promise<Tenant> {
    const { organizationId } = await this.org.resolve(actor);
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, isDeleted: false, organizationId },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async create(dto: CreateTenantDto, actor: string): Promise<Tenant> {
    const { organizationId } = await this.org.resolve(actor);
    return this.prisma.tenant.create({
      data: { ...dto, organizationId, createdBy: actor, updatedBy: actor },
    });
  }

  async update(id: string, dto: UpdateTenantDto, actor: string): Promise<Tenant> {
    await this.get(id, actor);
    return this.prisma.tenant.update({ where: { id }, data: { ...dto, updatedBy: actor } });
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    await this.get(id, actor);
    const active = await this.prisma.agreement.count({
      where: { tenantId: id, status: 'ACTIVE', isDeleted: false },
    });
    if (active > 0) throw new ConflictException('Tenant has an active agreement');
    await this.prisma.tenant.update({ where: { id }, data: { isDeleted: true, updatedBy: actor } });
    return { done: true };
  }
}
