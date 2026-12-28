import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { withMoney } from '../../common/utils/decimal';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AdminSubscriptionPlansQueryDto,
  AdminSubscriptionsQueryDto,
  CreateOwnerSubscriptionDto,
  CreateSubscriptionPlanDto,
  UpdateOwnerSubscriptionDto,
  UpdateSubscriptionPlanDto,
} from './dto/subscriptions.dto';

const PLAN_MONEY = ['monthlyPrice', 'annualPrice'] as const;
const subscriptionInclude = {
  plan: true,
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      users: {
        where: {
          isDeleted: false,
          role: 'OWNER' as const,
          user: { role: 'MANAGER', isDeleted: false },
        },
        select: {
          user: { select: { id: true, email: true, fullName: true, role: true, isDeleted: true } },
        },
      },
    },
  },
} satisfies Prisma.SubscriptionInclude;

@Injectable()
export class AdminSubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPlans(query: AdminSubscriptionPlansQueryDto) {
    const where: Prisma.SubscriptionPlanWhereInput = {
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.subscriptionPlan.findMany({
        where,
        orderBy: { monthlyPrice: 'asc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.subscriptionPlan.count({ where }),
    ]);
    return toPage(
      items.map((item) => withMoney(item, PLAN_MONEY)),
      total,
      query.page,
      query.limit,
    );
  }

  async createPlan(dto: CreateSubscriptionPlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException('A subscription plan with this name already exists');
    const plan = await this.prisma.subscriptionPlan.create({
      data: {
        name: dto.name,
        description: dto.description,
        monthlyPrice: dto.monthlyPrice,
        annualPrice: dto.annualPrice,
        maxProperties: dto.maxProperties,
        maxUnits: dto.maxUnits,
        features: dto.features as Prisma.InputJsonValue,
        isActive: dto.isActive ?? true,
      },
    });
    return withMoney(plan, PLAN_MONEY);
  }

  async updatePlan(id: string, dto: UpdateSubscriptionPlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Subscription plan not found');
    if (dto.name && dto.name !== existing.name) {
      const duplicate = await this.prisma.subscriptionPlan.findUnique({
        where: { name: dto.name },
      });
      if (duplicate)
        throw new ConflictException('A subscription plan with this name already exists');
    }
    const plan = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.monthlyPrice !== undefined ? { monthlyPrice: dto.monthlyPrice } : {}),
        ...(dto.annualPrice !== undefined ? { annualPrice: dto.annualPrice } : {}),
        ...(dto.maxProperties !== undefined ? { maxProperties: dto.maxProperties } : {}),
        ...(dto.maxUnits !== undefined ? { maxUnits: dto.maxUnits } : {}),
        ...(dto.features !== undefined ? { features: dto.features as Prisma.InputJsonValue } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return withMoney(plan, PLAN_MONEY);
  }

  async listSubscriptions(query: AdminSubscriptionsQueryDto) {
    const where: Prisma.SubscriptionWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.ownerUserId
        ? {
            organization: {
              users: { some: { userId: query.ownerUserId, role: 'OWNER', isDeleted: false } },
            },
          }
        : {}),
      ...(query.search
        ? { organization: { is: { name: { contains: query.search, mode: 'insensitive' } } } }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: subscriptionInclude,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.subscription.count({ where }),
    ]);
    return toPage(items.map(this.formatSubscription), total, query.page, query.limit);
  }

  async createSubscription(dto: CreateOwnerSubscriptionDto, actor: string) {
    const [organization, plan, owner] = await Promise.all([
      this.prisma.organization.findFirst({ where: { id: dto.organizationId, isDeleted: false } }),
      this.prisma.subscriptionPlan.findFirst({ where: { id: dto.planId, isActive: true } }),
      this.prisma.user.findFirst({
        where: { id: dto.ownerUserId, role: 'MANAGER', isDeleted: false },
      }),
    ]);
    if (!organization) throw new NotFoundException('Organization not found');
    if (!plan) throw new NotFoundException('Active subscription plan not found');
    if (!owner) throw new NotFoundException('Active property owner account not found');
    const current = await this.prisma.subscription.findFirst({
      where: {
        organizationId: dto.organizationId,
        status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] },
      },
      select: { id: true },
    });
    if (current) throw new ConflictException('The organization already has a current subscription');

    const subscription = await this.prisma.$transaction(async (tx) => {
      await tx.organizationUser.updateMany({
        where: {
          organizationId: dto.organizationId,
          role: 'OWNER',
          userId: { not: dto.ownerUserId },
          user: { role: 'MANAGER' },
          isDeleted: false,
        },
        data: { isDeleted: true },
      });
      await tx.organizationUser.updateMany({
        where: {
          userId: dto.ownerUserId,
          organizationId: { not: dto.organizationId },
          isDeleted: false,
        },
        data: { isDeleted: true },
      });
      await tx.organizationUser.upsert({
        where: {
          organizationId_userId: { organizationId: dto.organizationId, userId: dto.ownerUserId },
        },
        update: { role: 'OWNER', isDeleted: false },
        create: { organizationId: dto.organizationId, userId: dto.ownerUserId, role: 'OWNER' },
      });
      await tx.user.update({ where: { id: dto.ownerUserId }, data: { updatedBy: actor } });
      return tx.subscription.create({
        data: {
          organizationId: dto.organizationId,
          planId: dto.planId,
          status: dto.status ?? 'TRIALING',
          startsAt: dto.startsAt ? new Date(dto.startsAt) : new Date(),
          trialEndsAt: dto.trialEndsAt ? new Date(dto.trialEndsAt) : null,
          renewsAt: dto.renewsAt ? new Date(dto.renewsAt) : null,
        },
        include: subscriptionInclude,
      });
    });
    return this.formatSubscription(subscription);
  }

  async updateSubscription(id: string, dto: UpdateOwnerSubscriptionDto, actor: string) {
    const existing = await this.prisma.subscription.findUnique({
      where: { id },
      select: { id: true, organizationId: true },
    });
    if (!existing) throw new NotFoundException('Subscription not found');
    if (dto.planId) {
      const plan = await this.prisma.subscriptionPlan.findFirst({
        where: { id: dto.planId, isActive: true },
      });
      if (!plan) throw new NotFoundException('Active subscription plan not found');
    }
    if (dto.ownerUserId) {
      const owner = await this.prisma.user.findFirst({
        where: { id: dto.ownerUserId, role: 'MANAGER', isDeleted: false },
        select: { id: true },
      });
      if (!owner) throw new NotFoundException('Active property owner account not found');
    }
    const subscription = await this.prisma.$transaction(async (tx) => {
      if (dto.ownerUserId) {
        await tx.organizationUser.updateMany({
          where: {
            organizationId: existing.organizationId,
            role: 'OWNER',
            userId: { not: dto.ownerUserId },
            user: { role: 'MANAGER' },
            isDeleted: false,
          },
          data: { isDeleted: true },
        });
        await tx.organizationUser.updateMany({
          where: {
            userId: dto.ownerUserId,
            organizationId: { not: existing.organizationId },
            isDeleted: false,
          },
          data: { isDeleted: true },
        });
        await tx.organizationUser.upsert({
          where: {
            organizationId_userId: {
              organizationId: existing.organizationId,
              userId: dto.ownerUserId,
            },
          },
          update: { role: 'OWNER', isDeleted: false },
          create: {
            organizationId: existing.organizationId,
            userId: dto.ownerUserId,
            role: 'OWNER',
          },
        });
        await tx.user.update({ where: { id: dto.ownerUserId }, data: { updatedBy: actor } });
      }
      return tx.subscription.update({
        where: { id },
        data: {
          ...(dto.planId !== undefined ? { planId: dto.planId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.status === 'CANCELED' ? { canceledAt: new Date() } : {}),
          ...(dto.status !== undefined && dto.status !== 'CANCELED' ? { canceledAt: null } : {}),
          ...(dto.trialEndsAt !== undefined ? { trialEndsAt: new Date(dto.trialEndsAt) } : {}),
          ...(dto.renewsAt !== undefined ? { renewsAt: new Date(dto.renewsAt) } : {}),
        },
        include: subscriptionInclude,
      });
    });
    return this.formatSubscription(subscription);
  }

  private formatSubscription<T extends { plan: Prisma.SubscriptionPlanGetPayload<object> }>(
    subscription: T,
  ) {
    return { ...subscription, plan: withMoney(subscription.plan, PLAN_MONEY) };
  }
}
