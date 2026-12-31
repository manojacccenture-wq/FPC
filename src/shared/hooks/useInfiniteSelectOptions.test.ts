import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useInfiniteSelectOptions } from './useInfiniteSelectOptions';

interface Item {
  id: string;
  label: string;
}

describe('useInfiniteSelectOptions', () => {
  it('loads page 1, deduplicates items, and appends page 2 on loadMore', async () => {
    const fetchPage = vi.fn(async ({ page }: { scopeKey: string; page: number; pageSize: number; search?: string }) => {
      if (page === 1) {
        return {
          items: [
            { id: '1', label: 'Alpha' },
            { id: '1', label: 'Alpha Duplicate' },
            { id: '2', label: 'Beta' },
          ],
          pageNumber: 1,
          pageSize: 2,
          totalCount: 3,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        };
      }
      return {
        items: [
          { id: '2', label: 'Beta Duplicate' },
          { id: '3', label: 'Gamma' },
        ],
        pageNumber: 2,
        pageSize: 2,
        totalCount: 3,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      };
    });

    const { result } = renderHook(() =>
      useInfiniteSelectOptions<string, Item>({
        scopeKey: 'state-21',
        pageSize: 2,
        fetchPage,
        mapOption: (item) => ({ value: item.id, label: item.label }),
      })
    );

    await waitFor(() => expect(result.current.options).toHaveLength(2));
    expect(result.current.options).toEqual([
      { value: '1', label: 'Alpha' },
      { value: '2', label: 'Beta' },
    ]);
    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.loadMore();
    });

    await waitFor(() => expect(result.current.options).toHaveLength(3));
    expect(result.current.options.map((o) => o.value)).toEqual(['1', '2', '3']);
    expect(result.current.hasMore).toBe(false);
  });

  it('does not fetch when scopeKey is empty or disabled', async () => {
    const fetchPage = vi.fn();
    renderHook(() =>
      useInfiniteSelectOptions<string, Item>({
        scopeKey: '',
        fetchPage,
        mapOption: (item) => ({ value: item.id, label: item.label }),
      })
    );

    await Promise.resolve();
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('captures fetch errors and supports retry', async () => {
    let calls = 0;
    const fetchPage = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('Network unavailable');
      return {
        items: [{ id: '9', label: 'Recovered' }],
        pageNumber: 1,
        pageSize: 50,
        totalCount: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    });

    const { result } = renderHook(() =>
      useInfiniteSelectOptions<string, Item>({
        scopeKey: 's-1',
        fetchPage,
        mapOption: (item) => ({ value: item.id, label: item.label }),
      })
    );

    await waitFor(() => expect(result.current.error).toBe('Network unavailable'));

    act(() => {
      result.current.retry();
    });

    await waitFor(() => expect(result.current.options).toEqual([{ value: '9', label: 'Recovered' }]));
    expect(result.current.error).toBeNull();
  });
});
