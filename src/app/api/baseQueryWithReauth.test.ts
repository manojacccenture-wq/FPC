import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { BaseQueryApi } from '@reduxjs/toolkit/query';

vi.mock('../../shared/config/env', () => ({
  API_BASE_URL: 'http://localhost/api/v1',
}));

import { baseQueryWithReauth } from './baseQueryWithReauth';

function createMockApi(options: {
  activeFpcId?: string | null;
  endpoint?: string;
  dispatch?: ReturnType<typeof vi.fn>;
}): BaseQueryApi {
  return {
    signal: new AbortController().signal,
    abort: vi.fn(),
    dispatch: options.dispatch ?? vi.fn(),
    getState: () => ({ auth: { activeFpcId: options.activeFpcId ?? null } }),
    extra: undefined,
    endpoint: options.endpoint ?? 'getFarmersPaged',
    type: 'query',
  } as unknown as BaseQueryApi;
}

describe('baseQueryWithReauth', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('attaches X-XSRF-TOKEN, X-Active-Fpc-Id, and JSON Content-Type for tenant endpoints', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-abc-123; path=/';
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const req = input as Request;
      expect(req.headers.get('X-XSRF-TOKEN')).toBe('csrf-abc-123');
      expect(req.headers.get('X-Active-Fpc-Id')).toBe('fpc-tenant-1');
      expect(req.headers.get('Content-Type')).toBe('application/json');
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await baseQueryWithReauth(
      { url: '/farmers', method: 'GET' },
      createMockApi({ activeFpcId: 'fpc-tenant-1', endpoint: 'getFarmersPaged' }),
      {}
    );

    expect(result.data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('omits X-Active-Fpc-Id for excluded platform endpoints and extra.skipActiveFpcHeader', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const req = input as Request;
      expect(req.headers.get('X-Active-Fpc-Id')).toBeNull();
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    await baseQueryWithReauth(
      { url: '/catalog/commodities', method: 'GET' },
      createMockApi({ activeFpcId: 'fpc-tenant-1', endpoint: 'getCommoditiesPaged' }),
      {}
    );
    await baseQueryWithReauth(
      { url: '/platform/new-endpoint', method: 'GET' },
      createMockApi({ activeFpcId: 'fpc-tenant-1', endpoint: 'newPlatformQuery' }),
      { skipActiveFpcHeader: true }
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('omits Content-Type for FormData requests', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const req = input as Request;
      expect(req.headers.get('Content-Type')).not.toBe('application/json');
      return new Response(JSON.stringify({ uploaded: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const fd = new FormData();
    fd.append('file', new Blob(['hello'], { type: 'text/plain' }), 'a.txt');

    const result = await baseQueryWithReauth(
      { url: '/documents/upload', method: 'POST', body: fd },
      createMockApi({ activeFpcId: 'fpc-tenant-1', endpoint: 'customUpload' }),
      {}
    );

    expect(result.data).toEqual({ uploaded: true });
  });

  it('skips refresh and dispatches logout on 401 for /auth/me when XSRF-TOKEN cookie is absent', async () => {
    const dispatch = vi.fn();
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await baseQueryWithReauth(
      { url: '/auth/me', method: 'GET' },
      createMockApi({ dispatch, endpoint: 'getMe' }),
      {}
    );

    expect(result.error?.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/loggedOut' });
  });

  it('does not trigger refresh or logout on 403 Forbidden', async () => {
    document.cookie = 'XSRF-TOKEN=valid-csrf; path=/';
    const dispatch = vi.fn();
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await baseQueryWithReauth(
      { url: '/farmers', method: 'GET' },
      createMockApi({ dispatch, activeFpcId: 'fpc-1', endpoint: 'getFarmersPaged' }),
      {}
    );

    expect(result.error?.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('performs single-flight refresh on concurrent 401 responses and retries both', async () => {
    document.cookie = 'XSRF-TOKEN=old-csrf; path=/';
    let refreshCalls = 0;
    let farmersCalls = 0;
    let storesCalls = 0;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify({ refreshed: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/farmers')) {
        farmersCalls += 1;
        const status = farmersCalls === 1 ? 401 : 200;
        return new Response(JSON.stringify({ from: 'farmers' }), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      storesCalls += 1;
      const status = storesCalls === 1 ? 401 : 200;
      return new Response(JSON.stringify({ from: 'stores' }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const [r1, r2] = await Promise.all([
      baseQueryWithReauth(
        { url: '/farmers', method: 'GET' },
        createMockApi({ activeFpcId: 'fpc-1', endpoint: 'getFarmersPaged' }),
        {}
      ),
      baseQueryWithReauth(
        { url: '/stores', method: 'GET' },
        createMockApi({ activeFpcId: 'fpc-1', endpoint: 'getStores' }),
        {}
      ),
    ]);

    expect(refreshCalls).toBe(1);
    expect(r1.data).toEqual({ from: 'farmers' });
    expect(r2.data).toEqual({ from: 'stores' });
  });

  it('discards tenant response when activeFpcId changes mid-flight', async () => {
    let activeFpcId: string | null = 'fpc-A';
    const api = {
      signal: new AbortController().signal,
      abort: vi.fn(),
      dispatch: vi.fn(),
      getState: () => ({ auth: { activeFpcId } }),
      extra: undefined,
      endpoint: 'getFarmersPaged',
      type: 'query',
    } as unknown as BaseQueryApi;

    globalThis.fetch = vi.fn(async () => {
      activeFpcId = 'fpc-B';
      return new Response(JSON.stringify({ leaked: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const result = await baseQueryWithReauth({ url: '/farmers', method: 'GET' }, api, {});
    expect(result.data).toBeUndefined();
    expect(result.error?.status).toBe('CUSTOM_ERROR');
  });
});
