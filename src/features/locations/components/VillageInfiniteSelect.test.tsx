import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse, delay } from 'msw';
import { setupServer } from 'msw/node';
import { baseApi } from '../../../app/api/baseApi';
import { VillageInfiniteSelect } from './VillageInfiniteSelect';
import { Select } from '../../../shared/components/Select';

const server = setupServer();

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function renderWithStore(ui: React.ReactElement) {
  const store = createTestStore();
  return {
    store,
    ...render(<Provider store={store}>{ui}</Provider>),
  };
}

function makePageResponse(
  items: Array<{ code: number; name: string }>,
  totalCount: number,
  pageNumber: number,
  pageSize: number
) {
  const totalPages = Math.ceil(totalCount / pageSize);
  return {
    success: true,
    data: {
      items,
      totalCount,
      pageNumber,
      pageSize,
      totalPages,
      hasPreviousPage: pageNumber > 1,
      hasNextPage: pageNumber < totalPages,
    },
    error: null,
  };
}

describe('VillageInfiniteSelect & Select infinite-scroll foundation', () => {
  beforeAll(() => {
    server.listen({ onUnhandledFrame: 'bypass' });
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = vi.fn();
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    server.resetHandlers();
    vi.useRealTimers();
  });

  afterAll(() => {
    server.close();
  });

  it('loads first page on district selection, appends page 2 on scroll, prevents duplicates and repeated scroll requests, and stops at end', async () => {
    const requestedPages: number[] = [];

    server.use(
      http.get('http://localhost/api/v1/locations/districts/344/villages', ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? '1');
        requestedPages.push(page);

        if (page === 1) {
          return HttpResponse.json(
            makePageResponse(
              [
                { code: 101, name: 'Alpha Village' },
                { code: 102, name: 'Beta Village' },
              ],
              3,
              1,
              2
            )
          );
        }

        // Intentionally include duplicate code 102 to test deduplication
        return HttpResponse.json(
          makePageResponse(
            [
              { code: 102, name: 'Beta Village' },
              { code: 103, name: 'Gamma Village' },
            ],
            3,
            2,
            2
          )
        );
      })
    );

    renderWithStore(<VillageInfiniteSelect districtCode={344} pageSize={2} label="Village" />);

    const trigger = screen.getByRole('button', { name: /Village/i });
    await waitFor(() => {
      expect(requestedPages).toEqual([1]);
    });

    fireEvent.click(trigger);
    expect(await screen.findByRole('option', { name: 'Alpha Village' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Beta Village' })).toBeInTheDocument();

    const listbox = screen.getByRole('listbox');
    Object.defineProperty(listbox, 'scrollHeight', { value: 400, configurable: true });
    Object.defineProperty(listbox, 'clientHeight', { value: 200, configurable: true });
    Object.defineProperty(listbox, 'scrollTop', { value: 180, configurable: true });

    // Fire repeated scroll events near bottom — should only trigger page 2 once
    fireEvent.scroll(listbox);
    fireEvent.scroll(listbox);
    fireEvent.scroll(listbox);

    expect(await screen.findByRole('option', { name: 'Gamma Village' })).toBeInTheDocument();
    expect(requestedPages).toEqual([1, 2]);
    // Duplicate option 102 must not appear twice
    expect(screen.getAllByRole('option', { name: 'Beta Village' })).toHaveLength(1);

    // Scrolling again after hasNextPage=false must not request page 3
    fireEvent.scroll(listbox);
    await waitFor(() => {
      expect(requestedPages).toEqual([1, 2]);
    });
  });

  it('debounces server-side search and resets to page 1', async () => {
    const requests: Array<{ page: string | null; search: string | null }> = [];

    server.use(
      http.get('http://localhost/api/v1/locations/districts/344/villages', ({ request }) => {
        const url = new URL(request.url);
        const search = url.searchParams.get('search');
        requests.push({ page: url.searchParams.get('page'), search });

        if (search === 'bh') {
          return HttpResponse.json(
            makePageResponse([{ code: 405275, name: 'Bhurukundi' }], 1, 1, 50)
          );
        }

        return HttpResponse.json(
          makePageResponse([{ code: 101, name: 'Alipur' }], 1, 1, 50)
        );
      })
    );

    renderWithStore(
      <VillageInfiniteSelect districtCode={344} searchDebounceMs={150} label="Village" />
    );

    await waitFor(() => {
      expect(requests).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Village/i }));
    const searchInput = screen.getByPlaceholderText('Search village...');

    fireEvent.change(searchInput, { target: { value: 'b' } });
    fireEvent.change(searchInput, { target: { value: 'bh' } });

    // Debounced: should not fire immediately for 'b'
    expect(await screen.findByRole('option', { name: 'Bhurukundi' })).toBeInTheDocument();
    expect(requests.some((r) => r.search === 'b')).toBe(false);
    expect(requests.some((r) => r.search === 'bh' && r.page === '1')).toBe(true);
  });

  it('resets options on district change and ignores stale responses from earlier district', async () => {
    server.use(
      http.get('http://localhost/api/v1/locations/districts/344/villages', async () => {
        await delay(120);
        return HttpResponse.json(
          makePageResponse([{ code: 101, name: 'Stale Old District Village' }], 1, 1, 50)
        );
      }),
      http.get('http://localhost/api/v1/locations/districts/345/villages', async () => {
        return HttpResponse.json(
          makePageResponse([{ code: 201, name: 'Fresh New District Village' }], 1, 1, 50)
        );
      })
    );

    const store = createTestStore();
    const { rerender } = render(
      <Provider store={store}>
        <VillageInfiniteSelect districtCode={344} label="Village" />
      </Provider>
    );

    // Switch district before 344 resolves
    rerender(
      <Provider store={store}>
        <VillageInfiniteSelect districtCode={345} label="Village" />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Village/i }));
    expect(await screen.findByRole('option', { name: 'Fresh New District Village' })).toBeInTheDocument();

    // Wait past 344 delay to ensure stale response does not overwrite 345
    await act(async () => {
      await new Promise((r) => setTimeout(r, 150));
    });
    expect(screen.queryByRole('option', { name: 'Stale Old District Village' })).not.toBeInTheDocument();
  });

  it('displays error state and retries cleanly', async () => {
    let attempt = 0;
    server.use(
      http.get('http://localhost/api/v1/locations/districts/344/villages', () => {
        attempt++;
        if (attempt === 1) {
          return HttpResponse.json({ message: 'Server error' }, { status: 500 });
        }
        return HttpResponse.json(
          makePageResponse([{ code: 301, name: 'Recovered Village' }], 1, 1, 50)
        );
      })
    );

    renderWithStore(<VillageInfiniteSelect districtCode={344} label="Village" />);

    fireEvent.click(screen.getByRole('button', { name: /Village/i }));
    const retryBtn = await screen.findByRole('button', { name: /Retry/i });
    fireEvent.click(retryBtn);

    expect(await screen.findByRole('option', { name: 'Recovered Village' })).toBeInTheDocument();
  });

  it('preserves existing Select consumer behavior without infinite-scroll props', () => {
    const onChange = vi.fn();
    render(
      <Select
        label="State"
        placeholder="Select state"
        options={[
          { value: '21', label: 'Odisha' },
          { value: '20', label: 'Jharkhand' },
        ]}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /State/i }));
    expect(screen.queryByPlaceholderText('Search...')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Odisha' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
