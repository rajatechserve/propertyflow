import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;
const DEV_PASSWORD = 'Admin@123';
const DEFAULT_ORGANIZATION_SLUG = 'propertyflow';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const production = process.env.NODE_ENV === 'production';
    const email = (process.env.ADMIN_EMAIL || 'admin@propertyflow.com').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || (production ? '' : DEV_PASSWORD);
    if (!password || (production && password === DEV_PASSWORD)) {
      throw new Error('ADMIN_PASSWORD must be set to a unique value in production');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const existingAdmin = await prisma.user.findFirst({ where: { email, isDeleted: false } });
    const existingOrganization = await prisma.organization.findUnique({
      where: { slug: DEFAULT_ORGANIZATION_SLUG },
    });

    await prisma.$transaction(async (tx) => {
      const admin =
        existingAdmin ??
        (await tx.user.create({
          data: {
            email,
            passwordHash,
            fullName: 'System Admin',
            role: 'ADMIN',
          },
        }));
      const organization =
        existingOrganization ??
        (await tx.organization.create({
          data: { name: 'PropertyFlow', slug: DEFAULT_ORGANIZATION_SLUG },
        }));

      await tx.organizationUser.upsert({
        where: { organizationId_userId: { organizationId: organization.id, userId: admin.id } },
        update: { isDeleted: false, role: 'OWNER' },
        create: { organizationId: organization.id, userId: admin.id, role: 'OWNER' },
      });

      const plan = await tx.subscriptionPlan.upsert({
        where: { name: 'Basic' },
        update: { isActive: true },
        create: {
          name: 'Basic',
          description: 'Default PropertyFlow plan',
          monthlyPrice: 499,
          annualPrice: 4990,
          maxProperties: 5,
          maxUnits: 50,
          features: { reports: true, notifications: true },
        },
      });
      const activeSubscription = await tx.subscription.findFirst({
        where: { organizationId: organization.id, status: { in: ['TRIALING', 'ACTIVE'] } },
      });
      if (!activeSubscription) {
        await tx.subscription.create({
          data: {
            organizationId: organization.id,
            planId: plan.id,
            status: 'TRIALING',
            trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            startsAt: new Date(),
          },
        });
      }

      if (!existingOrganization) {
        await Promise.all([
          tx.property.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.unit.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.tenant.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.agreement.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.invoice.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.payment.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
          tx.document.updateMany({ where: { organizationId: null }, data: { organizationId: organization.id } }),
        ]);
      }
    });

    console.log(
      existingAdmin
        ? `Admin ${email} already existed; password left unchanged and organization access ensured.`
        : `Admin ${email} and default organization created.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
