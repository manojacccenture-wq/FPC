import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePaginationState } from './usePaginationState';

const setup = (initialPage = 1, initialPageSize = 10) =>
  renderHook(() => usePaginationState({ initialPage, initialPageSize }));

describe('usePaginationState', () => {
  it('resets to page 1 when the page size changes', () => {
    const { result } = setup();
    act(() => result.current.setPage(4));
    expect(result.current.pageNumber).toBe(4);

    act(() => result.current.changePageSize(25));
    expect(result.current.pageNumber).toBe(1);
    expect(result.current.pageSize).toBe(25);
    expect(result.current.paginationParams).toMatchObject({ pageNumber: 1, pageSize: 25 });
  });

  it('moves to the previous valid page when the last record on the last page is deleted', () => {
    const { result } = setup(3, 10);

    act(() => result.current.restorePageAfterRemoval(1, 21));

    expect(result.current.pageNumber).toBe(2);
  });

  it('moves to the highest valid page when several records are deleted', () => {
    const { result } = setup(3, 10);

    act(() => result.current.restorePageAfterRemoval(5, 25));

    expect(result.current.pageNumber).toBe(2);
  });

  it('returns to page 1 when only one page remains', () => {
    const { result } = setup(2, 10);

    act(() => result.current.restorePageAfterRemoval(3, 13));

    expect(result.current.pageNumber).toBe(1);
  });

  it('returns to page 1 when every record is deleted', () => {
    const { result } = setup(3, 10);

    act(() => result.current.restorePageAfterRemoval(21, 21));

    expect(result.current.pageNumber).toBe(1);
  });

  it('keeps the current page when it is still valid after a deletion', () => {
    const { result } = setup(2, 10);

    act(() => result.current.restorePageAfterRemoval(1, 21));

    expect(result.current.pageNumber).toBe(2);
  });

  it('ignores invalid removal counts', () => {
    const { result } = setup(2, 10);

    act(() => result.current.restorePageAfterRemoval(0, 21));
    expect(result.current.pageNumber).toBe(2);

    act(() => result.current.restorePageAfterRemoval(Number.NaN, 21));
    expect(result.current.pageNumber).toBe(2);
  });

  it('omits sort parameters when sortBy is unset so backend defaults apply, and defaults explicit sorts to descending', () => {
    const { result } = setup(1, 10);

    expect(result.current.sortBy).toBeUndefined();
    expect(result.current.sortDescending).toBe(true);
    expect(result.current.paginationParams).toEqual({ pageNumber: 1, pageSize: 10 });

    act(() => result.current.toggleSort('updatedAt'));
    expect(result.current.sortBy).toBe('updatedAt');
    expect(result.current.sortDirection).toBe('desc');
    expect(result.current.paginationParams).toMatchObject({
      pageNumber: 1,
      pageSize: 10,
      sortBy: 'updatedAt',
      sortDirection: 'desc',
    });

    act(() => result.current.toggleSort('updatedAt'));
    expect(result.current.sortDirection).toBe('asc');
    expect(result.current.paginationParams.sortDirection).toBe('asc');
  });
});
