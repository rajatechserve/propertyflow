import { Page } from '../types';

export function skipOf(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function toPage<T>(items: T[], total: number, page: number, limit: number): Page<T> {
  return { items, total, page, limit };
}