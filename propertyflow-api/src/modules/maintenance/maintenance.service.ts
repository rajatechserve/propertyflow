import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MaintenanceStatus, Prisma } from '@prisma/client';
import { Page } from '../../common/types';
import { withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import {
  CreateMaintenanceDto,
  CreateMaintenanceExpenseDto,
  ListMaintenanceQueryDto,
  UpdateMaintenanceStatusDto,
} from './maintenance.dto';

const FLOW: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ['ASSIGNED'],
  ASSIGNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
};

const INCLUDE = { expenses: true } satisfies Prisma.MaintenanceRequestInclude;
type RequestWithExpenses = Prisma.MaintenanceRequestGetPayload<{ include: typeof INCLUDE }>;

@Injectable()
export class MaintenanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: OrganizationContextService,
  ) {}

  async list(userId: string, query: ListMaintenanceQueryDto): Promise<Page<RequestWithExpenses>> {
    const { organizationId } = await this.context.resolve(userId);
    const where: Prisma.MaintenanceRequestWhereInput = { organizationId };
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.search) where.title = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.maintenanceRequest.findMany({
        where,
        include: INCLUDE,
        orderBy: { openedAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.maintenanceRequest.count({ where }),
    ]);
    return toPage(
      items.map((r) => this.format(r)),
      total,
      query.page,
      query.limit,
    );
  }

  async get(userId: string, id: string): Promise<RequestWithExpenses> {
    const { organizationId } = await this.context.resolve(userId);
    return this.find(organizationId, id);
  }

  async create(userId: string, dto: CreateMaintenanceDto): Promise<RequestWithExpenses> {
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
    if (dto.tenantId) {
      const tenant = await this.prisma.tenant.findFirst({
        where: { id: dto.tenantId, organizationId, isDeleted: false },
      });
      if (!tenant) throw new NotFoundException('Tenant not found');
    }
    const created = await this.prisma.maintenanceRequest.create({
      data: { ...dto, organizationId },
      include: INCLUDE,
    });
    return this.format(created);
  }

  async updateStatus(
    userId: string,
    id: string,
    dto: UpdateMaintenanceStatusDto,
  ): Promise<RequestWithExpenses> {
    const { organizationId } = await this.context.resolve(userId);
    const current = await this.find(organizationId, id);
    if (!FLOW[current.status].includes(dto.status)) {
      throw new BadRequestException(`Cannot move from ${current.status} to ${dto.status}`);
    }
    if (dto.status === 'ASSIGNED' && !dto.assignedTo) {
      throw new BadRequestException('assignedTo is required when assigning');
    }
    if (dto.status === 'RESOLVED' && !dto.resolutionNotes) {
      throw new BadRequestException('resolutionNotes is required when resolving');
    }
    const updated = await this.prisma.maintenanceRequest.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.assignedTo ? { assignedTo: dto.assignedTo } : {}),
        ...(dto.resolutionNotes ? { resolutionNotes: dto.resolutionNotes } : {}),
        ...(dto.status === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
        ...(dto.status === 'CLOSED' ? { closedAt: new Date() } : {}),
      },
      include: INCLUDE,
    });
    return this.format(updated);
  }

  /** Records the expense and its accounting entry atomically. */
  async addExpense(
    userId: string,
    id: string,
    dto: CreateMaintenanceExpenseDto,
  ): Promise<RequestWithExpenses> {
    const { organizationId } = await this.context.resolve(userId);
    const request = await this.find(organizationId, id);
    await this.prisma.$transaction(async (tx) => {
      const expense = await tx.maintenanceExpense.create({
        data: {
          organizationId,
          requestId: id,
          propertyId: request.propertyId,
          description: dto.description,
          amount: dto.amount,
          expenseDate: new Date(dto.expenseDate),
        },
      });
      await tx.accountingEntry.create({
        data: {
          organizationId,
          propertyId: request.propertyId,
          type: 'EXPENSE',
          description: `Maintenance: ${dto.description}`,
          amount: dto.amount,
          entryDate: new Date(dto.expenseDate),
          referenceType: 'MaintenanceExpense',
          referenceId: expense.id,
        },
      });
    });
    return this.find(organizationId, id);
  }

  private async find(organizationId: string, id: string): Promise<RequestWithExpenses> {
    const request = await this.prisma.maintenanceRequest.findFirst({
      where: { id, organizationId },
      include: INCLUDE,
    });
    if (!request) throw new NotFoundException('Maintenance request not found');
    return this.format(request);
  }

  private format(request: RequestWithExpenses): RequestWithExpenses {
    return { ...request, expenses: request.expenses.map((e) => withMoney(e, ['amount'])) };
  }
}
