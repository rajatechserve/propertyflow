import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Property } from '@prisma/client';
import { Page } from '../../common/types';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePropertyDto, ListPropertiesQueryDto, UpdatePropertyDto } from './properties.dto';

@Injectable()
export class PropertiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListPropertiesQueryDto): Promise<Page<Property>> {
    const where: Prisma.PropertyWhereInput = { isDeleted: false };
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

  async get(id: string): Promise<Property> {
    const property = await this.prisma.property.findFirst({ where: { id, isDeleted: false } });
    if (!property) throw new NotFoundException('Property not found');
    return property;
  }

  create(dto: CreatePropertyDto, actor: string): Promise<Property> {
    return this.prisma.property.create({ data: { ...dto, createdBy: actor, updatedBy: actor } });
  }

  async update(id: string, dto: UpdatePropertyDto, actor: string): Promise<Property> {
    await this.get(id);
    return this.prisma.property.update({ where: { id }, data: { ...dto, updatedBy: actor } });
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    await this.get(id);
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
