import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { BCRYPT_ROUNDS } from '../../common/constants';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { skipOf, toPage } from '../../common/utils/pagination';
import { loadEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { AcceptInvitationDto, CreateInvitationDto, RegisterDeviceDto } from './invitations.dto';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: PaginationQueryDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const where = { organizationId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.tenantInvitation.findMany({
        where,
        select: {
          id: true,
          tenantId: true,
          email: true,
          mobileNumber: true,
          expiresAt: true,
          acceptedAt: true,
          createdAt: true,
          tenant: { select: { firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.tenantInvitation.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  /** The raw token is returned once; only its SHA-256 is persisted. */
  async create(dto: CreateInvitationDto, actor: string) {
    const { organizationId } = await this.org.resolve(actor);
    const tenant = await this.prisma.tenant.findFirst({ where: { id: dto.tenantId, organizationId, isDeleted: false } });
    if (!tenant) throw new NotFoundException('Tenant not found');
    if (tenant.userId) throw new ConflictException('Tenant already has an account');

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    const mobileNumber = dto.mobileNumber ?? tenant.mobileNumber;
    const invitation = await this.prisma.tenantInvitation.create({
      data: {
        organizationId,
        tenantId: tenant.id,
        email: dto.email ?? tenant.email,
        mobileNumber,
        tokenHash: hashToken(token),
        expiresAt,
      },
    });
    const inviteLink = `${loadEnv().appBaseUrl}/accept-invite?token=${token}`;
    await this.notifications.dispatch(
      organizationId,
      'WHATSAPP',
      mobileNumber,
      `Hi ${tenant.firstName}, you have been invited to the PropertyFlow tenant app: ${inviteLink}`,
    );
    return { id: invitation.id, token, expiresAt, inviteLink };
  }

  async accept(dto: AcceptInvitationDto): Promise<{ done: boolean; email: string }> {
    const invitation = await this.prisma.tenantInvitation.findUnique({
      where: { tokenHash: hashToken(dto.token) },
      include: { tenant: true },
    });
    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date() || !invitation.tenant) {
      throw new BadRequestException('Invitation is invalid or has expired');
    }
    const email = (dto.email ?? invitation.email ?? invitation.tenant.email ?? '').toLowerCase();
    if (!email) throw new BadRequestException('An email address is required');
    if (await this.prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, isDeleted: false } })) {
      throw new ConflictException('An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const tenant = invitation.tenant;

    await this.prisma.$transaction(async (tx) => {
      // Single-use claim: only one concurrent accept can flip acceptedAt from null.
      const claimed = await tx.tenantInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count === 0) throw new BadRequestException('Invitation is invalid or has expired');
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: 'TENANT',
          fullName: dto.fullName ?? `${tenant.firstName} ${tenant.lastName}`,
        },
      });
      await tx.organizationUser.create({
        data: { organizationId: invitation.organizationId, userId: user.id, role: 'TENANT' },
      });
      await tx.tenant.update({ where: { id: tenant.id }, data: { userId: user.id } });
    });
    return { done: true, email };
  }

  async registerDevice(dto: RegisterDeviceDto, actor: string) {
    const scope = await this.org.resolveMember(actor);
    const tenant = await this.prisma.tenant.findFirst({ where: { userId: actor, isDeleted: false }, select: { id: true } });
    await this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: {
        organizationId: scope.organizationId,
        userId: actor,
        tenantId: tenant?.id,
        token: dto.token,
        platform: dto.platform,
      },
      update: {
        organizationId: scope.organizationId,
        userId: actor,
        tenantId: tenant?.id ?? null,
        platform: dto.platform,
        lastSeenAt: new Date(),
      },
    });
    return { registered: true };
  }
}
