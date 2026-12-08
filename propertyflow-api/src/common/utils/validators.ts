import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches, ValidationOptions, registerDecorator } from 'class-validator';
import { isValidDateOnly } from './dates';

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function verhoeffValid(digits: string): boolean {
  let c = 0;
  const reversed = digits.split('').reverse();
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][Number(reversed[i])]];
  }
  return c === 0;
}

export function normalizeMobile(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  let v = value.replace(/[\s-]/g, '');
  if (v.startsWith('+91')) v = v.slice(3);
  else if (v.length === 12 && v.startsWith('91')) v = v.slice(2);
  return v;
}

export function normalizeDigits(value: unknown): unknown {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '') : value;
}

export function isAadhaar(value: unknown): boolean {
  return typeof value === 'string' && /^[2-9]\d{11}$/.test(value) && verhoeffValid(value);
}

export function isMoneyString(value: unknown, positive: boolean): boolean {
  if (typeof value !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(value)) return false;
  return positive ? Number(value) > 0 : true;
}

function custom(
  name: string,
  validate: (value: unknown) => boolean,
  message: string,
  options?: ValidationOptions,
): PropertyDecorator {
  return (object: object, propertyName: string | symbol) =>
    registerDecorator({
      name,
      target: object.constructor,
      propertyName: String(propertyName),
      options,
      validator: {
        validate: (value: unknown) => validate(value),
        defaultMessage: (args) => `${args?.property ?? 'value'} ${message}`,
      },
    });
}

export const Trim = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

export const IsIndianMobile = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => normalizeMobile(value)),
    Matches(/^[6-9]\d{9}$/, { message: '$property must be a valid 10-digit Indian mobile number' }),
  );

export const IsAadhaar = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => normalizeDigits(value)),
    custom('isAadhaar', isAadhaar, 'must be a valid 12-digit Aadhaar number'),
  );

export const IsPan = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim().toUpperCase() : value,
    ),
    Matches(/^[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z]$/, {
      message: '$property must be a valid PAN (e.g. ABCPE1234F)',
    }),
  );

export const IsPincode = (): PropertyDecorator =>
  applyDecorators(
    Trim(),
    Matches(/^[1-9]\d{5}$/, { message: '$property must be a valid 6-digit Indian pincode' }),
  );

export const IsMoney = (positive = false): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'number' && Number.isFinite(value) ? String(value) : value,
    ),
    custom(
      'isMoney',
      (v) => isMoneyString(v, positive),
      positive
        ? 'must be a positive amount with up to 2 decimal places'
        : 'must be a non-negative amount with up to 2 decimal places',
    ),
  );

export const IsDateOnly = (): PropertyDecorator =>
  custom('isDateOnly', isValidDateOnly, 'must be a valid date in YYYY-MM-DD format');

/** Accepts YYYY-MM-DD or a full ISO timestamp; the time portion is discarded. */
export const IsDateInput = (): PropertyDecorator =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? value.slice(0, 10) : value,
    ),
    IsDateOnly(),
  );