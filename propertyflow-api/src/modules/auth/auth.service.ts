import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { BCRYPT_ROUNDS } from '../../common/constants';
import { AuthUser, JwtPayload } from '../../common/types';
import { AuthRepository } from './auth.repository';
import { ChangePasswordDto, LoginDto } from './dto/auth.dto';

const DUMMY_HASH = bcrypt.hashSync('propertyflow-timing-equaliser', 4);

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string; user: AuthUser }> {
    const user = await this.repository.findUserByEmail(dto.email);
    const valid = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: randomUUID(),
      tv: user.tokenVersion,
    };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, user: { id: user.id, email: user.email, role: user.role } };
  }

  /** Validates signature, revocation list and token version; returns the principal. */
  async authenticate(token: string): Promise<AuthUser> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (await this.repository.isRevoked(payload.jti)) {
      throw new UnauthorizedException('Token has been revoked');
    }
    const user = await this.repository.findUserById(payload.sub);
    if (!user || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    return { id: user.id, email: user.email, role: user.role };
  }

  async profile(userId: string): Promise<AuthUser & { fullName: string | null }> {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    return { id: user.id, email: user.email, role: user.role, fullName: user.fullName };
  }

  async logout(token: string): Promise<{ done: boolean }> {
    const payload = await this.jwt.verifyAsync<JwtPayload>(token);
    const expiresAt = new Date((payload.exp ?? Math.floor(Date.now() / 1000)) * 1000);
    await this.repository.revokeToken(payload.jti, payload.sub, expiresAt);
    return { done: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<{ done: boolean }> {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must differ from the current password');
    }
    const hash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.repository.updatePassword(userId, hash);
    return { done: true };
  }

  purgeExpiredRevocations(): Promise<number> {
    return this.repository.purgeExpiredRevocations(new Date());
  }
}