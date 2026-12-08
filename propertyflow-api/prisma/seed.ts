import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;
const DEV_PASSWORD = 'Admin@123';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const production = process.env.NODE_ENV === 'production';
    const email = (process.env.ADMIN_EMAIL || 'admin@propertyflow.com').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || (production ? '' : DEV_PASSWORD);
    if (!password || (production && password === DEV_PASSWORD)) {
      throw new Error('ADMIN_PASSWORD must be set to a unique value in production');
    }
    const existing = await prisma.user.findFirst({ where: { email, isDeleted: false } });
    if (existing) {
      console.log(`Admin ${email} already exists; password left unchanged.`);
      return;
    }
    await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        fullName: 'System Admin',
        role: 'ADMIN',
      },
    });
    console.log(`Admin ${email} created.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
