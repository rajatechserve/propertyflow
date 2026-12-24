import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Page } from '../../common/types';
import { withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreateUnitDto, ListUnitsQueryDto, UpdateUnitDto } from './units.dto';

const MONEY = ['rentAmount', 'maintenanceAmount'] as const;
const INCLUDE = { property: { select: { id: true, propertyName: true } } } satisfies Prisma.UnitInclude;

type UnitWithProperty = Prisma.UnitGetPayload<{ include: typeof INCLUDE }>;

@Injectable()
export class UnitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async list(query: ListUnitsQueryDto, actor: string): Promise<Page<UnitWithProperty>> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.UnitWhereInput = {
      isDeleted: false,
      organizationId,
      property: { isDeleted: false },
    };
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.status) where.status = query.status;
    if (query.search) where.unitNumber = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.unit.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ propertyId: 'asc' }, { unitNumber: 'asc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.unit.count({ where }),
    ]);
    return toPage(
      items.map((u) => withMoney(u, MONEY)),
      total,
      query.page,
      query.limit,
    );
  }

  async get(id: string, actor: string): Promise<UnitWithProperty> {
    const { organizationId } = await this.org.resolve(actor);
    const unit = await this.prisma.unit.findFirst({
      where: { id, isDeleted: false, organizationId },
      include: INCLUDE,
    });
    if (!unit) throw new NotFoundException('Unit not found');
    return withMoney(unit, MONEY);
  }

  async create(dto: CreateUnitDto, actor: string): Promise<UnitWithProperty> {
    const { organizationId } = await this.org.resolve(actor);
    const property = await this.prisma.property.findFirst({
      where: { id: dto.propertyId, isDeleted: false, organizationId },
    });
    if (!property) throw new NotFoundException('Property not found');
    await this.org.assertWithinPlan(organizationId, 'unit');
    await this.assertUnique(dto.propertyId, dto.unitNumber);
    const unit = await this.prisma.unit.create({
      data: { ...dto, organizationId, createdBy: actor, updatedBy: actor },
      include: INCLUDE,
    });
    return withMoney(unit, MONEY);
  }

  async update(id: string, dto: UpdateUnitDto, actor: string): Promise<UnitWithProperty> {
    const current = await this.get(id, actor);
    if (dto.unitNumber && dto.unitNumber !== current.unitNumber) {
      await this.assertUnique(current.propertyId, dto.unitNumber, id);
    }
    const unit = await this.prisma.unit.update({
      where: { id },
      data: { ...dto, updatedBy: actor },
      include: INCLUDE,
    });
    return withMoney(unit, MONEY);
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    await this.get(id, actor);
    const active = await this.prisma.agreement.count({
      where: { unitId: id, status: 'ACTIVE', isDeleted: false },
    });
    if (active > 0) throw new ConflictException('Unit has an active agreement');
    await this.prisma.unit.update({ where: { id }, data: { isDeleted: true, updatedBy: actor } });
    return { done: true };
  }

  private async assertUnique(propertyId: string, unitNumber: string, exceptId?: string): Promise<void> {
    const existing = await this.prisma.unit.findFirst({
      where: {
        propertyId,
        isDeleted: false,
        unitNumber: { equals: unitNumber, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    if (existing) throw new ConflictException('Unit number already exists in this property');
  }
}
