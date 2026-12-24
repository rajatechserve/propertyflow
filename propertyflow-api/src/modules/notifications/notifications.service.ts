import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationChannel, Prisma } from '@prisma/client';
import { today } from '../../common/utils/dates';
import { dec, fmt } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { MessageProvider, renderTemplate } from './message.provider';
import {
  CreateTemplateDto,
  ListLogsQueryDto,
  ListTemplatesQueryDto,
  RentReminderDto,
  SendNotificationDto,
  UpdateTemplateDto,
} from './notifications.dto';

const DEFAULT_REMINDER = 'Hi {{tenantName}}, rent of Rs {{amount}} for {{month}}/{{year}} is pending. Please pay at the earliest.';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
    private readonly provider: MessageProvider,
  ) {}

  async listTemplates(query: ListTemplatesQueryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.NotificationTemplateWhereInput = { organizationId };
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notificationTemplate.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.notificationTemplate.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async createTemplate(dto: CreateTemplateDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const existing = await this.prisma.notificationTemplate.findFirst({
      where: { organizationId, name: dto.name, channel: dto.channel },
    });
    if (existing) throw new ConflictException('A template with this name and channel already exists');
    return this.prisma.notificationTemplate.create({ data: { organizationId, ...dto } });
  }

  async updateTemplate(id: string, dto: UpdateTemplateDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const found = await this.prisma.notificationTemplate.findFirst({ where: { id, organizationId } });
    if (!found) throw new NotFoundException('Template not found');
    return this.prisma.notificationTemplate.update({ where: { id }, data: dto });
  }

  async listLogs(query: ListLogsQueryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.NotificationLogWhereInput = { organizationId };
    if (query.search) where.recipient = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notificationLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.notificationLog.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  async send(dto: SendNotificationDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    let body = dto.message;
    let templateId: string | undefined;
    if (dto.templateId) {
      const template = await this.prisma.notificationTemplate.findFirst({
        where: { id: dto.templateId, organizationId, isActive: true },
      });
      if (!template) throw new NotFoundException('Template not found');
      templateId = template.id;
      body = renderTemplate(template.template, dto.variables);
    }
    if (!body) throw new BadRequestException('Provide a message or a templateId');
    return this.dispatch(organizationId, dto.channel, dto.recipient, body, templateId);
  }

  /** Delivers and records the outcome; used by the API and by invitations. */
  async dispatch(
    organizationId: string,
    channel: NotificationChannel,
    recipient: string,
    message: string,
    templateId?: string,
  ) {
    const result = await this.provider.deliver(channel, recipient, message);
    return this.prisma.notificationLog.create({
      data: {
        organizationId,
        templateId,
        recipient,
        channel,
        status: result.ok ? 'SENT' : 'FAILED',
        providerMessageId: result.providerMessageId,
        payload: { message, ...(result.error ? { error: result.error } : {}) },
        sentAt: result.ok ? new Date() : null,
      },
    });
  }

  async sendRentReminders(dto: RentReminderDto, actor: string): Promise<{ sent: number; failed: number }> {
    const { organizationId } = await this.org.resolve(actor);
    if (dto.channel !== 'WHATSAPP' && dto.channel !== 'SMS') {
      throw new BadRequestException('Reminders support WHATSAPP or SMS');
    }
    const now = today();
    const month = dto.month ?? now.getUTCMonth() + 1;
    const year = dto.year ?? now.getUTCFullYear();
    const template = await this.prisma.notificationTemplate.findFirst({
      where: { organizationId, name: 'rent_reminder', channel: dto.channel, isActive: true },
    });
    const invoices = await this.prisma.invoice.findMany({
      where: { organizationId, isDeleted: false, month, year, status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
      include: { agreement: { include: { tenant: true } } },
    });
    let sent = 0;
    let failed = 0;
    for (const invoice of invoices) {
      const tenant = invoice.agreement.tenant;
      const outstanding = dec(invoice.rentAmount).minus(dec(invoice.paidAmount));
      const message = renderTemplate(template?.template ?? DEFAULT_REMINDER, {
        tenantName: `${tenant.firstName} ${tenant.lastName}`,
        amount: fmt(outstanding),
        month: String(month),
        year: String(year),
      });
      const log = await this.dispatch(organizationId, dto.channel, tenant.mobileNumber, message, template?.id);
      if (log.status === 'FAILED') failed += 1;
      else sent += 1;
    }
    return { sent, failed };
  }
}

