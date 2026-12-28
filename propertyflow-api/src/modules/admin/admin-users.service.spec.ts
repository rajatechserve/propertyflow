import { BadRequestException } from '@nestjs/common';
import { AdminUsersService } from './admin-users.service';

function build() {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    organization: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    organizationUser: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  return { prisma, service: new AdminUsersService(prisma as never) };
}

describe('AdminUsersService', () => {
  it('requires property owners to have an organization', async () => {
    const { service } = build();
    await expect(
      service.create(
        {
          email: 'owner@example.com',
          role: 'MANAGER',
          password: 'Strong@123',
        },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not allow the last administrator to be disabled', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-2', role: 'ADMIN', isDeleted: false });
    prisma.user.count.mockResolvedValue(0);

    await expect(service.update('admin-2', { isActive: false }, 'admin-1')).rejects.toThrow(
      'At least one active administrator is required',
    );
  });

  it('prevents an administrator from disabling their own account', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN', isDeleted: false });

    await expect(service.update('admin-1', { isActive: false }, 'admin-1')).rejects.toThrow(
      'cannot disable',
    );
  });

  it('returns paginated accounts without credential fields', async () => {
    const { service, prisma } = build();
    prisma.$transaction.mockResolvedValue([
      [
        {
          id: 'user-1',
          email: 'owner@example.com',
          fullName: 'Owner',
          role: 'MANAGER',
          isDeleted: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          organizationUsers: [],
        },
      ],
      1,
    ]);

    const result = await service.list({ page: 1, limit: 20 });
    expect(result).toEqual(expect.objectContaining({ total: 1, page: 1, limit: 20 }));
    expect(result.items[0]).toEqual(expect.objectContaining({ status: 'ACTIVE' }));
    expect(result.items[0]).not.toHaveProperty('passwordHash');
  });
});
