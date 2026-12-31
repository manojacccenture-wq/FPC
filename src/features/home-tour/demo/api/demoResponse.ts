import type { DemoResult } from './demoApiTypes';
import { DEMO_TS } from '../demoFixtures';
import { toNumber } from './demoRequest';

export function envelope<T>(data: T, message = 'Sample demo response (DEMO MODE).'): { data: unknown } {
  return {
    data: {
      success: true,
      data,
      message,
      timestampUtc: DEMO_TS,
      correlationId: 'demo-correlation',
    },
  };
}

export function ok<T>(data: T, message?: string): DemoResult {
  return envelope(data, message);
}

export function direct<T>(data: T): DemoResult {
  return { data };
}

export function fail(status: number, message: string): DemoResult {
  return { error: { status, data: { success: false, data: null, message, errors: [] } } };
}

export function pageResult<T>(
  items: T[],
  query: URLSearchParams,
  defaultPageSize = 10
): {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex: number;
  lastItemIndex: number;
} {
  const pageNumber = Math.max(1, toNumber(query.get('pageNumber'), 1));
  const pageSize = Math.max(1, toNumber(query.get('pageSize'), defaultPageSize));
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const start = (pageNumber - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    totalCount,
    pageNumber,
    pageSize,
    totalPages,
    hasPreviousPage: pageNumber > 1,
    hasNextPage: pageNumber < totalPages,
    firstItemIndex: totalCount === 0 ? 0 : start + 1,
    lastItemIndex: start + pageItems.length,
  };
}

export function numberWords(amount: number): string {
  return `Rupees ${Math.round(amount)} Only (Sample Demo)`;
}
