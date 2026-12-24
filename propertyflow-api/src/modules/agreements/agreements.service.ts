import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Page } from '../../common/types';
import { parseDateOnly, today } from '../../common/utils/dates';
import { withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreateAgreementDto, ListAgreementsQueryDto, UpdateAgreementDto } from './agreements.dto';

const MONEY = ['monthlyRent', 'securityDeposit'] as const;
const INCLUDE = {
  tenant: { select: { id: true, firstName: true, lastName: true } },
  property: { select: { id: true, propertyName: true } },
  unit: { select: { id: true, unitNumber: true } },
} satisfies Prisma.AgreementInclude;

type AgreementFull = Prisma.AgreementGetPayload<{ include: typeof INCLUDE }>;

@Injectable()
export class AgreementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  async list(query: ListAgreementsQueryDto, actor: string): Promise<Page<AgreementFull>> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.AgreementWhereInput = { isDeleted: false, organizationId };
    if (query.status) where.status = query.status;
    if (query.tenantId) where.tenantId = query.tenantId;
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.unitId) where.unitId = query.unitId;
    if (query.search) {
      const contains = { contains: query.search, mode: 'insensitive' as const };
      where.OR = [
        { tenant: { firstName: contains } },
        { tenant: { lastName: contains } },
        { property: { propertyName: contains } },
        { unit: { unitNumber: contains } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.agreement.findMany({
        where,
        include: INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.agreement.count({ where }),
    ]);
    return toPage(
      items.map((a) => withMoney(a, MONEY)),
      total,
      query.page,
      query.limit,
    );
  }

  async get(id: string, actor: string): Promise<AgreementFull> {
    const { organizationId } = await this.org.resolve(actor);
    const agreement = await this.prisma.agreement.findFirst({
      where: { id, isDeleted: false, organizationId },
      include: INCLUDE,
    });
    if (!agreement) throw new NotFoundException('Agreement not found');
    return withMoney(agreement, MONEY);
  }

  async create(dto: CreateAgreementDto, actor: string): Promise<AgreementFull> {
    const { organizationId } = await this.org.resolve(actor);
    const start = parseDateOnly(dto.startDate);
    const end = parseDateOnly(dto.endDate);
    if (end <= start) throw new BadRequestException('endDate must be after startDate');

    const id = await this.prisma.$transaction(async (tx) => {
      const [tenant, unit] = await Promise.all([
        tx.tenant.findFirst({ where: { id: dto.tenantId, isDeleted: false, organizationId } }),
        tx.unit.findFirst({ where: { id: dto.unitId, isDeleted: false, organizationId } }),
      ]);
      if (!tenant) throw new NotFoundException('Tenant not found');
      if (!unit) throw new NotFoundException('Unit not found');
      if (unit.propertyId !== dto.propertyId) {
        throw new BadRequestException('Unit does not belong to the selected property');
      }
      // Serialise concurrent agreement creation for the same unit.
      await tx.$queryRaw`SELECT id FROM "Unit" WHERE id = ${dto.unitId}::uuid FOR UPDATE`;
      const active = await tx.agreement.count({
        where: { unitId: dto.unitId, status: 'ACTIVE', isDeleted: false },
      });
      if (active > 0) throw new ConflictException('Unit already has an active agreement');

      const created = await tx.agreement.create({
        data: {
          organizationId,
          tenantId: dto.tenantId,
          propertyId: dto.propertyId,
          unitId: dto.unitId,
          startDate: start,
          endDate: end,
          monthlyRent: dto.monthlyRent,
          securityDeposit: dto.securityDeposit ?? '0',
          dueDay: dto.dueDay ?? 5,
          createdBy: actor,
          updatedBy: actor,
        },
      });
      await tx.unit.update({ where: { id: dto.unitId }, data: { status: 'OCCUPIED', updatedBy: actor } });
      return created.id;
    });
    return this.get(id, actor);
  }

  async update(id: string, dto: UpdateAgreementDto, actor: string): Promise<AgreementFull> {
    const current = await this.get(id, actor);
    const data: Prisma.AgreementUpdateInput = { updatedBy: actor };
    if (dto.endDate) {
      const end = parseDateOnly(dto.endDate);
      if (end <= current.startDate) throw new BadRequestException('endDate must be after startDate');
      data.endDate = end;
    }
    if (dto.monthlyRent) data.monthlyRent = dto.monthlyRent;
    if (dto.securityDeposit) data.securityDeposit = dto.securityDeposit;
    if (dto.dueDay) data.dueDay = dto.dueDay;

    await this.prisma.$transaction(async (tx) => {
      if (dto.status && dto.status !== current.status) {
        data.status = dto.status;
        if (dto.status === 'ACTIVE') {
          const other = await tx.agreement.count({
            where: { unitId: current.unitId, status: 'ACTIVE', isDeleted: false, id: { not: id } },
          });
          if (other > 0) throw new ConflictException('Unit already has an active agreement');
          data.terminatedAt = null;
          await tx.unit.update({ where: { id: current.unitId }, data: { status: 'OCCUPIED', updatedBy: actor } });
        } else {
          if (dto.status === 'TERMINATED') data.terminatedAt = today();
          await tx.unit.update({ where: { id: current.unitId }, data: { status: 'VACANT', updatedBy: actor } });
        }
      }
      await tx.agreement.update({ where: { id }, data });
    });
    return this.get(id, actor);
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    const current = await this.get(id, actor);
    await this.prisma.$transaction(async (tx) => {
      await tx.agreement.update({ where: { id }, data: { isDeleted: true, updatedBy: actor } });
      if (current.status === 'ACTIVE') {
        await tx.unit.update({ where: { id: current.unitId }, data: { status: 'VACANT', updatedBy: actor } });
      }
    });
    return { done: true };
  }
}
