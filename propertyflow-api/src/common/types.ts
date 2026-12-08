import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  jti: string;
  tv: number;
  exp?: number;
  iat?: number;
}

export type Actor = string | null;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}