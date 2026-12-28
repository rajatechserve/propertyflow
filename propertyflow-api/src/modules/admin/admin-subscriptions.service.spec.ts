import { ConflictException, NotFoundException } from '@nestjs/common';
import { AdminSubscriptionsService } from './admin-subscriptions.service';

function build() {
  const prisma = {
    organization: { findFirst: jest.fn() },
    subscriptionPlan: { findFirst: jest.fn(), findUnique: jest.fn() },
    user: { findFirst: jest.fn(), update: jest.fn() },
    subscription: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    organizationUser: { updateMany: jest.fn(), upsert: jest.fn() },
    $transaction: jest.fn(),
  };
  return { prisma, service: new AdminSubscriptionsService(prisma as never) };
}

describe('AdminSubscriptionsService', () => {
  it('rejects an inactive or non-owner account when creating a subscription', async () => {
    const { service, prisma } = build();
    prisma.organization.findFirst.mockResolvedValue({ id: 'org-1' });
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1' });
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.createSubscription(
        { organizationId: 'org-1', planId: 'plan-1', ownerUserId: 'tenant-1' },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a second current subscription for an organization', async () => {
    const { service, prisma } = build();
    prisma.organization.findFirst.mockResolvedValue({ id: 'org-1' });
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1' });
    prisma.user.findFirst.mockResolvedValue({ id: 'owner-1', role: 'MANAGER' });
    prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-old' });

    await expect(
      service.createSubscription(
        { organizationId: 'org-1', planId: 'plan-1', ownerUserId: 'owner-1' },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('links the selected property owner before creating the subscription', async () => {
    const { service, prisma } = build();
    prisma.organization.findFirst.mockResolvedValue({ id: 'org-1' });
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1' });
    prisma.user.findFirst.mockResolvedValue({ id: 'owner-1', role: 'MANAGER' });
    prisma.subscription.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockImplementation(async (callback) =>
      callback({
        organizationUser: prisma.organizationUser,
        user: prisma.user,
        subscription: {
          create: jest.fn().mockResolvedValue({
            id: 'sub-1',
            organizationId: 'org-1',
            planId: 'plan-1',
            status: 'TRIALING',
            plan: { id: 'plan-1', monthlyPrice: '499.00', annualPrice: '4990.00' },
            organization: {
              id: 'org-1',
              name: 'Example',
              slug: 'example',
              users: [{ user: { id: 'owner-1', email: 'owner@example.com' } }],
            },
          }),
        },
      }),
    );

    const result = await service.createSubscription(
      { organizationId: 'org-1', planId: 'plan-1', ownerUserId: 'owner-1' },
      'admin-1',
    );

    expect(prisma.organizationUser.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { role: 'OWNER', isDeleted: false },
        create: expect.objectContaining({ role: 'OWNER' }),
      }),
    );
    expect(result.plan.monthlyPrice).toBe('499.00');
  });
});
