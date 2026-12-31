import { describe, expect, it } from 'vitest';
import { fpcAdminRoutes } from './index';

describe('fpcAdminRoutes', () => {
  it('registers all domain routes with no duplicate paths', () => {
    const children = fpcAdminRoutes.children ?? [];
    const paths = children
      .map((route) => route.path)
      .filter((p): p is string => typeof p === 'string');

    expect(children.length).toBe(50); // 1 index redirect + 49 named routes
    expect(new Set(paths).size).toBe(paths.length);

    // Spot-check critical paths across all 4 domain route arrays
    expect(paths).toContain('dashboard');
    expect(paths).toContain('register');
    expect(paths).toContain('farmers');
    expect(paths).toContain('farmers/:farmerId/finance');
    expect(paths).toContain('shareholders');
    expect(paths).toContain('inventory/transfers/:id');
    expect(paths).toContain('stores/:storeId/edit');
    expect(paths).toContain('buyers/:buyerId');
    expect(paths).toContain('suppliers/:supplierId');
    expect(paths).toContain('procurement/farmer-orders/manage');
    expect(paths).toContain('sales/orders/:orderId/document');
  });
});
