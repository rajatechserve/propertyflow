import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Property } from '@prisma/client';
import { Page } from '../../common/types';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreatePropertyDto, ListPropertiesQueryDto, UpdatePropertyDto } from './properties.dto';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async list(query: ListPropertiesQueryDto, actor: string): Promise<Page<Property>> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.PropertyWhereInput = { isDeleted: false, organizationId };
    if (query.propertyType) where.propertyType = query.propertyType;
    if (query.search) {
      const contains = { contains: query.search, mode: 'insensitive' as const };
      where.OR = [{ propertyName: contains }, { city: contains }, { address: contains }];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.property.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async get(id: string, actor: string): Promise<Property> {
    const { organizationId } = await this.org.resolve(actor);
    const property = await this.prisma.property.findFirst({
      where: { id, isDeleted: false, organizationId },
    });
    if (!property) throw new NotFoundException('Property not found');
    return property;
  }

  async create(dto: CreatePropertyDto, actor: string): Promise<Property> {
    const { organizationId } = await this.org.resolve(actor);
    await this.org.assertWithinPlan(organizationId, 'property');
    return this.prisma.property.create({
      data: { ...dto, organizationId, createdBy: actor, updatedBy: actor },
    });
  }

  async update(id: string, dto: UpdatePropertyDto, actor: string): Promise<Property> {
    await this.get(id, actor);
    return this.prisma.property.update({ where: { id }, data: { ...dto, updatedBy: actor } });
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    await this.get(id, actor);
    const active = await this.prisma.agreement.count({
      where: { propertyId: id, status: 'ACTIVE', isDeleted: false },
    });
    if (active > 0) throw new ConflictException('Property has active agreements');
    await this.prisma.$transaction([
      this.prisma.unit.updateMany({
        where: { propertyId: id, isDeleted: false },
        data: { isDeleted: true, updatedBy: actor },
      }),
      this.prisma.property.update({ where: { id }, data: { isDeleted: true, updatedBy: actor } }),
    ]);
    return { done: true };
  }
}
