import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { EntityLookupSelect } from './EntityLookupSelect';
import type { EntityLookupFetchArgs } from '../types/entityLookup.types';
import type { PagedResult } from '../types/pagination.types';

interface SampleItem {
  id: string;
  code: string;
  name: string;
  meta: string;
}

function makePage(
  items: SampleItem[],
  pageNumber: number,
  pageSize: number,
  totalCount: number
): PagedResult<SampleItem> {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return {
    items,
    pageNumber,
    pageSize,
    totalCount,
    totalPages,
    hasPreviousPage: pageNumber > 1,
    hasNextPage: pageNumber < totalPages,
  };
}

function ControlledLookup(props: {
  fetchPage: (args: EntityLookupFetchArgs) => {
    unwrap: () => Promise<PagedResult<SampleItem>>;
    abort?: () => void;
  };
  minSearchLength?: number;
  initialValue?: string;
  fallback?: { value: string; label: string } | null;
  allowClear?: boolean;
  onSelectSpy?: (item: SampleItem | null) => void;
}) {
  const [value, setValue] = useState(props.initialValue ?? '');
  return (
    <EntityLookupSelect<SampleItem>
      label="Farmer"
      placeholder="Select farmer..."
      value={value}
      onChange={(next, item) => {
        setValue(next);
        props.onSelectSpy?.(item);
      }}
      minSearchLength={props.minSearchLength ?? 0}
      debounceMs={20}
      pageSize={2}
      selectedOptionFallback={props.fallback ?? null}
      allowClear={props.allowClear}
      clearLabel="All farmers"
      fetchPage={props.fetchPage}
      mapOption={(item) => ({
        value: item.id,
        label: item.name,
        description: `${item.code} · ${item.meta}`,
        raw: item,
      })}
    />
  );
}

describe('EntityLookupSelect', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fires zero requests before open, fetches page 1 on open, and loads page 2 without duplicates', async () => {
    const fetchSpy = vi.fn((args: EntityLookupFetchArgs) => ({
      unwrap: async () => {
        if (args.pageNumber === 1) {
          return makePage(
            [
              { id: '1', code: 'FRM-001', name: 'Asha Devi', meta: 'Rampur' },
              { id: '2', code: 'FRM-002', name: 'Bikash Das', meta: 'Sitapur' },
            ],
            1,
            2,
            3
          );
        }
        return makePage(
          [
            // Intentional duplicate id '2' to verify deduplication
            { id: '2', code: 'FRM-002', name: 'Bikash Das', meta: 'Sitapur' },
            { id: '3', code: 'FRM-003', name: 'Chandan Roy', meta: 'Rampur' },
          ],
          2,
          2,
          3
        );
      },
      abort: vi.fn(),
    }));

    render(<ControlledLookup fetchPage={fetchSpy} />);

    // Zero API requests on initial mount
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Farmer' }));
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Asha Devi/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /Bikash Das/i })).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith({ search: undefined, pageNumber: 1, pageSize: 2 });

    // Load page 2 via accessible Load more button
    fireEvent.click(screen.getByRole('button', { name: /Load more results/i }));
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Chandan Roy/i })).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('option')).toHaveLength(3);
    // Final page reached: Load more button disappears and scrolling triggers no extra request
    expect(screen.queryByRole('button', { name: /Load more results/i })).not.toBeInTheDocument();
    fireEvent.scroll(screen.getByRole('listbox'), { target: { scrollTop: 9999 } });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('aborts superseded request, drops stale response, and preserves selected label across searches', async () => {
    let resolveFirst!: (value: PagedResult<SampleItem>) => void;
    const abortFirst = vi.fn();
    const fetchSpy = vi.fn((args: EntityLookupFetchArgs) => {
      if (args.search === 'old') {
        return {
          unwrap: () =>
            new Promise<PagedResult<SampleItem>>((resolve) => {
              resolveFirst = resolve;
            }),
          abort: abortFirst,
        };
      }
      if (args.search === 'new') {
        return {
          unwrap: async () =>
            makePage([{ id: '9', code: 'FRM-009', name: 'Neha Singh', meta: 'Bokaro' }], 1, 2, 1),
          abort: vi.fn(),
        };
      }
      return {
        unwrap: async () =>
          makePage([{ id: '1', code: 'FRM-001', name: 'Asha Devi', meta: 'Rampur' }], 1, 2, 1),
        abort: vi.fn(),
      };
    });

    const onSelectSpy = vi.fn();
    render(<ControlledLookup fetchPage={fetchSpy} onSelectSpy={onSelectSpy} />);

    fireEvent.click(screen.getByRole('button', { name: 'Farmer' }));
    await waitFor(() => expect(screen.getByRole('option', { name: /Asha Devi/i })).toBeInTheDocument());

    // Select Asha Devi
    fireEvent.click(screen.getByRole('option', { name: /Asha Devi/i }));
    expect(onSelectSpy).toHaveBeenCalledWith({
      id: '1',
      code: 'FRM-001',
      name: 'Asha Devi',
      meta: 'Rampur',
    });

    // Reopen and type 'old' then rapidly type 'new'
    fireEvent.click(screen.getByRole('button', { name: 'Farmer' }));
    const searchInput = screen.getByPlaceholderText('Search by name or code...');
    fireEvent.change(searchInput, { target: { value: 'old' } });
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith({ search: 'old', pageNumber: 1, pageSize: 2 }));

    fireEvent.change(searchInput, { target: { value: 'new' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /Neha Singh/i })).toBeInTheDocument());
    expect(abortFirst).toHaveBeenCalled();

    // Resolve stale 'old' response after 'new' has rendered — must be ignored
    await act(async () => {
      resolveFirst(makePage([{ id: '8', code: 'FRM-008', name: 'Stale Old', meta: 'X' }], 1, 2, 1));
    });
    expect(screen.queryByRole('option', { name: /Stale Old/i })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Neha Singh/i })).toBeInTheDocument();

    // Selected trigger label still displays Asha Devi even though search excludes her
    fireEvent.keyDown(searchInput, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Farmer' })).toHaveTextContent('Asha Devi');
  });

  it('shows API error message and retries failed page cleanly', async () => {
    let attempts = 0;
    const fetchSpy = vi.fn(() => ({
      unwrap: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw { status: 500, data: { detail: 'Temporary lookup failure' } };
        }
        return makePage([{ id: '1', code: 'FRM-001', name: 'Asha Devi', meta: 'Rampur' }], 1, 2, 1);
      },
      abort: vi.fn(),
    }));

    render(<ControlledLookup fetchPage={fetchSpy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Farmer' }));

    await waitFor(() => {
      expect(screen.getByText('Temporary lookup failure')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Asha Devi/i })).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('supports keyboard ArrowDown and Enter directly from search input', async () => {
    const fetchSpy = vi.fn(() => ({
      unwrap: async () =>
        makePage(
          [
            { id: '1', code: 'FRM-001', name: 'Asha Devi', meta: 'Rampur' },
            { id: '2', code: 'FRM-002', name: 'Bikash Das', meta: 'Sitapur' },
          ],
          1,
          2,
          2
        ),
      abort: vi.fn(),
    }));

    render(<ControlledLookup fetchPage={fetchSpy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Farmer' }));
    await waitFor(() => expect(screen.getByRole('option', { name: /Bikash Das/i })).toBeInTheDocument());

    const input = screen.getByPlaceholderText('Search by name or code...');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Farmer' })).toHaveTextContent('Bikash Das');
    });
  });

  it('preserves preselected fallback option label before opening dropdown', () => {
    const fetchSpy = vi.fn();
    render(
      <ControlledLookup
        fetchPage={fetchSpy}
        initialValue="42"
        fallback={{ value: '42', label: 'Preselected Farmer · FRM-042' }}
      />
    );
    expect(screen.getByRole('button', { name: 'Farmer' })).toHaveTextContent('Preselected Farmer · FRM-042');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
