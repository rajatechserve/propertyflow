import { Prisma } from '@prisma/client';

export type DecimalInput = Prisma.Decimal | string | number;

export function dec(value: DecimalInput | null | undefined): Prisma.Decimal {
  return new Prisma.Decimal(value ?? 0);
}

export function fmt(value: DecimalInput | null | undefined): string {
  return dec(value).toFixed(2);
}

/** Returns a shallow copy whose listed Decimal fields are fixed two-decimal strings. */
export function withMoney<T extends object>(obj: T, keys: readonly string[]): T {
  const copy = { ...obj } as Record<string, unknown>;
  for (const key of keys) {
    const value = copy[key];
    if (value !== undefined && value !== null) {
      copy[key] = fmt(value as DecimalInput);
    }
  }
  return copy as T;
}