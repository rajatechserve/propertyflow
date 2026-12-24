import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VisitorEntry, VisitorStatus } from '@prisma/client';
import { Page } from '../../common/types';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreateVisitorDto, ListVisitorsQueryDto } from './visitors.dto';

@Injectable()
export class VisitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: OrganizationContextService,
  ) {}

  async list(userId: string, query: ListVisitorsQueryDto): Promise<Page<VisitorEntry>> {
    const { organizationId } = await this.context.resolve(userId);
    const where: Prisma.VisitorEntryWhereInput = { organizationId };
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { visitorName: { contains: query.search, mode: 'insensitive' } },
        { mobileNumber: { contains: query.search } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.visitorEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.visitorEntry.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async create(userId: string, dto: CreateVisitorDto): Promise<VisitorEntry> {
    const { organizationId } = await this.context.resolve(userId);
    const property = await this.prisma.property.findFirst({
      where: { id: dto.propertyId, organizationId, isDeleted: false },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (dto.unitId) {
      const unit = await this.prisma.unit.findFirst({
        where: { id: dto.unitId, propertyId: dto.propertyId, isDeleted: false },
      });
      if (!unit) throw new NotFoundException('Unit not found in this property');
    }
    return this.prisma.visitorEntry.create({ data: { ...dto, organizationId } });
  }

  approve(userId: string, id: string): Promise<VisitorEntry> {
    return this.transition(userId, id, [VisitorStatus.EXPECTED], {
      approvedAt: new Date(),
    });
  }

  reject(userId: string, id: string): Promise<VisitorEntry> {
    return this.transition(userId, id, [VisitorStatus.EXPECTED], {
      status: VisitorStatus.REJECTED,
    });
  }

  checkIn(userId: string, id: string): Promise<VisitorEntry> {
    return this.transition(userId, id, [VisitorStatus.EXPECTED], {
      status: VisitorStatus.CHECKED_IN,
      checkInAt: new Date(),
    });
  }

  checkOut(userId: string, id: string): Promise<VisitorEntry> {
    return this.transition(userId, id, [VisitorStatus.CHECKED_IN], {
      status: VisitorStatus.CHECKED_OUT,
      checkOutAt: new Date(),
    });
  }

  private async transition(
    userId: string,
    id: string,
    allowedFrom: VisitorStatus[],
    data: Prisma.VisitorEntryUpdateInput,
  ): Promise<VisitorEntry> {
    const { organizationId } = await this.context.resolve(userId);
    const visitor = await this.prisma.visitorEntry.findFirst({ where: { id, organizationId } });
    if (!visitor) throw new NotFoundException('Visitor entry not found');
    if (!allowedFrom.includes(visitor.status)) {
      throw new BadRequestException(`Visitor is ${visitor.status}; action not allowed`);
    }
    return this.prisma.visitorEntry.update({ where: { id }, data });
  }
}
