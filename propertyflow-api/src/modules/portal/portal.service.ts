import { BadRequestException, Injectable } from '@nestjs/common';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { dec, fmt, withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { CreateInvoiceOrderDto, VerifyPaymentDto } from '../razorpay/razorpay.dto';
import { RazorpayService } from '../razorpay/razorpay.service';
import { PortalMaintenanceDto, PortalVisitorDto } from './portal.dto';

/** Every query is pinned to the tenant resolved from the token, never to client-supplied ids. */
@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
    private readonly razorpay: RazorpayService,
  ) {}

  async me(actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const [tenant, agreement] = await Promise.all([
      this.prisma.tenant.findFirstOrThrow({
        where: { id: tenantId },
        select: { id: true, firstName: true, lastName: true, mobileNumber: true, email: true },
      }),
      this.prisma.agreement.findFirst({
        where: { tenantId, organizationId, isDeleted: false, status: 'ACTIVE' },
        orderBy: { startDate: 'desc' },
        include: {
          property: { select: { propertyName: true, address: true, city: true } },
          unit: { select: { unitNumber: true } },
        },
      }),
    ]);
    return { tenant, agreement: agreement ? withMoney(agreement, ['monthlyRent', 'securityDeposit']) : null };
  }

  async invoices(query: PaginationQueryDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const where = { organizationId, isDeleted: false, agreement: { tenantId } };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return toPage(
      items.map((i) => ({
        ...withMoney(i, ['rentAmount', 'paidAmount']),
        balance: fmt(dec(i.rentAmount).minus(dec(i.paidAmount))),
      })),
      total,
      query.page,
      query.limit,
    );
  }

  async payments(query: PaginationQueryDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const where = { organizationId, isDeleted: false, invoice: { agreement: { tenantId } } };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        orderBy: { paymentDate: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return toPage(
      items.map((p) => withMoney(p, ['amountPaid'])),
      total,
      query.page,
      query.limit,
    );
  }

  async listMaintenance(query: PaginationQueryDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const where = { organizationId, tenantId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.maintenanceRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.maintenanceRequest.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async createMaintenance(dto: PortalMaintenanceDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const agreement = await this.activeAgreement(organizationId, tenantId);
    return this.prisma.maintenanceRequest.create({
      data: {
        organizationId,
        tenantId,
        propertyId: agreement.propertyId,
        unitId: agreement.unitId,
        title: dto.title,
        description: dto.description,
        priority: dto.priority,
      },
    });
  }

  async listVisitors(query: PaginationQueryDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const agreement = await this.activeAgreement(organizationId, tenantId);
    const where = { organizationId, propertyId: agreement.propertyId, unitId: agreement.unitId };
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

  async createVisitor(dto: PortalVisitorDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    const agreement = await this.activeAgreement(organizationId, tenantId);
    return this.prisma.visitorEntry.create({
      data: {
        organizationId,
        propertyId: agreement.propertyId,
        unitId: agreement.unitId,
        visitorName: dto.visitorName,
        mobileNumber: dto.mobileNumber,
        purpose: dto.purpose,
      },
    });
  }

  async payOrder(dto: CreateInvoiceOrderDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    return this.razorpay.createInvoiceOrder(organizationId, dto, tenantId);
  }

  async payVerify(dto: VerifyPaymentDto, actor: string) {
    const { organizationId, tenantId } = await this.org.resolveTenant(actor);
    return this.razorpay.verifyInvoicePayment(organizationId, dto, tenantId);
  }

  private async activeAgreement(organizationId: string, tenantId: string) {
    const agreement = await this.prisma.agreement.findFirst({
      where: { organizationId, tenantId, isDeleted: false, status: 'ACTIVE' },
      orderBy: { startDate: 'desc' },
    });
    if (!agreement) throw new BadRequestException('No active agreement found for this tenant');
    return agreement;
  }
}
