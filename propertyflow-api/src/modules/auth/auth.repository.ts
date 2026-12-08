import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, isDeleted: false },
    });
  }

  findUserById(id: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { id, isDeleted: false } });
  }

  async isRevoked(jti: string): Promise<boolean> {
    const count = await this.prisma.revokedToken.count({ where: { jti, isDeleted: false } });
    return count > 0;
  }

  async revokeToken(jti: string, userId: string, expiresAt: Date): Promise<void> {
    await this.prisma.revokedToken.upsert({
      where: { jti },
      update: {},
      create: { jti, userId, expiresAt, createdBy: userId, updatedBy: userId },
    });
  }

  updatePassword(id: string, passwordHash: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { passwordHash, tokenVersion: { increment: 1 }, updatedBy: id },
    });
  }

  async purgeExpiredRevocations(now: Date): Promise<number> {
    const result = await this.prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: now } } });
    return result.count;
  }
}