import { describe, expect, it } from 'vitest';
import { buildUrl, toSortQueryParams } from './urlBuilder';

describe('urlBuilder & toSortQueryParams', () => {
  it('omits sort parameters when sortBy is omitted so backend defaults apply', () => {
    expect(toSortQueryParams(undefined)).toEqual({});
    expect(toSortQueryParams({ pageNumber: 1, pageSize: 10 })).toEqual({});
    expect(toSortQueryParams({ pageNumber: 1, pageSize: 10, sortDescending: false })).toEqual({});
  });

  it('defaults sortDirection to desc when sortBy is supplied without direction', () => {
    expect(toSortQueryParams({ sortBy: 'updatedAt' })).toEqual({
      sortBy: 'updatedAt',
      sortDirection: 'desc',
    });
  });

  it('respects explicit sortDirection, legacy sortDescending=false, and secondary thenBy/thenDirection', () => {
    expect(toSortQueryParams({ sortBy: 'name', sortDescending: false })).toEqual({
      sortBy: 'name',
      sortDirection: 'asc',
    });

    expect(
      toSortQueryParams({
        sortBy: 'updatedAt',
        sortDirection: 'desc',
        thenBy: 'name',
        thenDirection: 'asc',
      })
    ).toEqual({
      sortBy: 'updatedAt',
      sortDirection: 'desc',
      thenBy: 'name',
      thenDirection: 'asc',
    });
  });

  it('serializes distinct cache/query URLs across different sort options', () => {
    const u1 = buildUrl('/api/v1/farmers', { pageNumber: 1, pageSize: 10 });
    const u2 = buildUrl('/api/v1/farmers', {
      pageNumber: 1,
      pageSize: 10,
      ...toSortQueryParams({ sortBy: 'fullName', sortDirection: 'asc' }),
    });
    const u3 = buildUrl('/api/v1/farmers', {
      pageNumber: 1,
      pageSize: 10,
      ...toSortQueryParams({ sortBy: 'fullName', sortDirection: 'desc' }),
    });

    expect(u1).toBe('/api/v1/farmers?pageNumber=1&pageSize=10');
    expect(u2).toBe('/api/v1/farmers?pageNumber=1&pageSize=10&sortBy=fullName&sortDirection=asc');
    expect(u3).toBe('/api/v1/farmers?pageNumber=1&pageSize=10&sortBy=fullName&sortDirection=desc');
    expect(new Set([u1, u2, u3]).size).toBe(3);
  });
});
