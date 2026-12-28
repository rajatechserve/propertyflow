import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrganizationRole, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from '../../common/constants';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AdminUsersQueryDto,
  CreateAdminUserDto,
  UpdateAdminUserDto,
  UserAccountStatus,
} from './dto/admin-users.dto';

function membershipRole(role: Role): OrganizationRole {
  if (role === 'TENANT') return 'TENANT';
  if (role === 'MANAGER') return 'OWNER';
  return 'ADMIN';
}

const userSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isDeleted: true,
  createdAt: true,
  updatedAt: true,
  organizationUsers: {
    where: { isDeleted: false },
    select: {
      id: true,
      role: true,
      organization: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminUsersQueryDto) {
    const where: Prisma.UserWhereInput = {
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { isDeleted: query.status === UserAccountStatus.INACTIVE } : {}),
      ...(query.organizationId
        ? {
            organizationUsers: {
              some: { organizationId: query.organizationId, isDeleted: false },
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return toPage(
      items.map((user) => ({ ...user, status: user.isDeleted ? 'INACTIVE' : 'ACTIVE' })),
      total,
      query.page,
      query.limit,
    );
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user) throw new NotFoundException('User not found');
    return { ...user, status: user.isDeleted ? 'INACTIVE' : 'ACTIVE' };
  }

  async create(dto: CreateAdminUserDto, actor: string) {
    if (dto.role !== 'ADMIN' && !dto.organizationId) {
      throw new BadRequestException(
        'Property owners and tenants require an organization assignment',
      );
    }
    const existing = await this.prisma.user.findFirst({
      where: { email: { equals: dto.email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existing) throw new ConflictException('An account with this email already exists');
    if (dto.organizationId) await this.requireOrganization(dto.organizationId);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email,
          fullName: dto.fullName,
          role: dto.role,
          passwordHash,
          createdBy: actor,
          updatedBy: actor,
        },
        select: userSelect,
      });
      if (dto.organizationId) {
        await tx.organizationUser.create({
          data: {
            organizationId: dto.organizationId,
            userId: user.id,
            role: membershipRole(dto.role),
          },
        });
      }
      return {
        ...user,
        organizationUsers: dto.organizationId
          ? await tx.organizationUser.findMany({
              where: { userId: user.id, isDeleted: false },
              select: userSelect.organizationUsers.select,
            })
          : [],
        status: 'ACTIVE',
      };
    });
  }

  async update(id: string, dto: UpdateAdminUserDto, actor: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, isDeleted: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (dto.organizationId) await this.requireOrganization(dto.organizationId);
    const nextRole = dto.role ?? user.role;
    const nextActive = dto.isActive ?? !user.isDeleted;
    if (id === actor && (!nextActive || nextRole !== 'ADMIN')) {
      throw new BadRequestException('You cannot disable or change your own administrator role');
    }
    if (user.role === 'ADMIN' && (!nextActive || nextRole !== 'ADMIN')) {
      const otherAdmins = await this.prisma.user.count({
        where: { id: { not: id }, role: 'ADMIN', isDeleted: false },
      });
      if (otherAdmins === 0)
        throw new BadRequestException('At least one active administrator is required');
    }
    if (nextRole !== 'ADMIN' && dto.organizationId === undefined) {
      const membership = await this.prisma.organizationUser.findFirst({
        where: { userId: id, isDeleted: false },
        select: { id: true },
      });
      if (!membership)
        throw new BadRequestException(
          'Property owners and tenants require an organization assignment',
        );
    }

    await this.prisma.$transaction(async (tx) => {
      const securityChanged =
        (dto.role !== undefined && dto.role !== user.role) ||
        (dto.isActive !== undefined && dto.isActive !== !user.isDeleted);
      await tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.isActive !== undefined ? { isDeleted: !dto.isActive } : {}),
          ...(securityChanged ? { tokenVersion: { increment: 1 } } : {}),
          updatedBy: actor,
        },
      });
      if (dto.organizationId) {
        await tx.organizationUser.updateMany({
          where: { userId: id, organizationId: { not: dto.organizationId }, isDeleted: false },
          data: { isDeleted: true },
        });
        await tx.organizationUser.upsert({
          where: {
            organizationId_userId: { organizationId: dto.organizationId, userId: id },
          },
          update: { role: membershipRole(nextRole), isDeleted: false },
          create: {
            organizationId: dto.organizationId,
            userId: id,
            role: membershipRole(nextRole),
          },
        });
      } else if (dto.role) {
        await tx.organizationUser.updateMany({
          where: { userId: id, isDeleted: false },
          data: { role: membershipRole(dto.role) },
        });
      }
    });
    return this.get(id);
  }

  async organizations(query: AdminUsersQueryDto) {
    const where: Prisma.OrganizationWhereInput = {
      isDeleted: false,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({
        where,
        select: {
          id: true,
          name: true,
          slug: true,
          users: {
            where: {
              isDeleted: false,
              role: 'OWNER',
              user: { role: 'MANAGER', isDeleted: false },
            },
            select: {
              user: {
                select: { id: true, email: true, fullName: true, role: true, isDeleted: true },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.organization.count({ where }),
    ]);
    return toPage(items, total, query.page, query.limit);
  }

  private async requireOrganization(id: string): Promise<void> {
    const organization = await this.prisma.organization.findFirst({
      where: { id, isDeleted: false },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');
  }
}
