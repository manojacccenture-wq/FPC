import { describe, expect, it } from 'vitest';
import type { CurrentUserProfile } from '../../features/auth/slices/authSlice';
import { NAVIGATION_CONFIG } from './navigation.config';
import {
  filterNavigationGroupsByAccess,
  filterNavigationGroupsByQuery,
  findActiveNavigationMatch,
  resolveBreadcrumbFromConfig,
} from './navigationMatcher';

const FULL_FPC_PERMISSIONS = [
  'fpc:read',
  'fpc:update',
  'farmer:view',
  'shareholder:view',
  'survey:view',
  'store:view',
  'buyer:view',
  'supplier:view',
  'procurement:view',
  'sales:view',
  'supplier_procurement:view',
  'farmer_sale:view',
];

function makeUser(permissions: string[] = FULL_FPC_PERMISSIONS): CurrentUserProfile {
  return {
    userId: 'u-1',
    email: 'admin@fpc.test',
    fullName: 'Asha Verma',
    isTwoFactorEnabled: false,
    activeFpcId: 'fpc-1',
    activeFpcName: 'Green Valley FPC',
    activeRoleCode: 'FpcAdmin',
    permissions,
    memberships: [
      {
        fpcId: 'fpc-1',
        fpcName: 'Green Valley FPC',
        roleId: 'r-1',
        roleName: 'FPC Administrator',
        roleCode: 'FpcAdmin',
        isActive: true,
      },
    ],
  };
}

describe('navigation.config & navigationMatcher', () => {
  it('preserves all 12 FPC Admin Home Tour item identifiers', () => {
    const ids = new Set<string>();
    for (const group of NAVIGATION_CONFIG.FpcAdmin.groups) {
      for (const item of group.items) {
        if (item.subItems?.length) {
          for (const sub of item.subItems) ids.add(sub.id);
        } else {
          ids.add(item.id);
        }
      }
    }

    const expectedIds = [
      'fpc-dashboard',
      'fpc-register',
      'fpc-farmers',
      'fpc-shareholders',
      'fpc-surveys',
      'fpc-stores',
      'fpc-buyers',
      'fpc-suppliers',
      'fpc-procurement',
      'fpc-buyer-sales',
      'fpc-purchase-orders',
      'fpc-farmer-orders',
      'fpc-inventory-overview',
      'fpc-inventory-commodity',
      'fpc-inventory-farmer-products',
      'fpc-inventory-godowns',
      'fpc-inventory-transfers',
    ];

    for (const id of expectedIds) {
      expect(ids.has(id)).toBe(true);
    }
    expect(ids.size).toBe(17);
    expect(NAVIGATION_CONFIG.TsfAdmin.groups[0].items[0].id).toBe('fpc-management');
  });

  it('matches nested routes accurately using longest-prefix matching', () => {
    const groups = NAVIGATION_CONFIG.FpcAdmin.groups;

    expect(findActiveNavigationMatch('/fpc/dashboard', groups)?.item.id).toBe('fpc-dashboard');
    expect(findActiveNavigationMatch('/fpc/register', groups)?.item.id).toBe('fpc-register');
    expect(findActiveNavigationMatch('/fpc/farmers/f-1/finance', groups)?.subItem?.id).toBe('fpc-farmers');
    expect(findActiveNavigationMatch('/fpc/procurement', groups)?.subItem?.id).toBe('fpc-procurement');
    expect(findActiveNavigationMatch('/fpc/procurement/new', groups)?.subItem?.id).toBe('fpc-procurement');
    expect(findActiveNavigationMatch('/fpc/procurement/unknown', groups)).toBeUndefined();
    expect(findActiveNavigationMatch('/fpc/procurement/purchase-orders/po-1', groups)?.subItem?.id).toBe(
      'fpc-purchase-orders'
    );
    expect(findActiveNavigationMatch('/fpc/procurement/input-catalogue/manage', groups)?.subItem?.id).toBe(
      'fpc-purchase-orders'
    );
    expect(findActiveNavigationMatch('/fpc/sales/orders/ord-1/review', groups)?.subItem?.id).toBe(
      'fpc-buyer-sales'
    );
    expect(findActiveNavigationMatch('/fpc/sales/orders/ord-1/document', groups)?.subItem?.id).toBe(
      'fpc-buyer-sales'
    );
    expect(findActiveNavigationMatch('/fpc/procurement/farmer-orders/history', groups)?.subItem?.id).toBe(
      'fpc-farmer-orders'
    );
    expect(findActiveNavigationMatch('/fpc/procurement/farmer-orders/reversals/r-9', groups)?.subItem?.id).toBe(
      'fpc-farmer-orders'
    );
    expect(findActiveNavigationMatch('/fpc/stores/s-1/edit', groups)?.item.id).toBe('fpc-stores');
    expect(findActiveNavigationMatch('/fpc/inventory', groups)?.item.id).toBe('fpc-inventory');
    expect(findActiveNavigationMatch('/fpc/inventory', groups)?.subItem?.id).toBe(
      'fpc-inventory-overview'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/commodity', groups)?.item.id).toBe('fpc-inventory');
    expect(findActiveNavigationMatch('/fpc/inventory/commodity', groups)?.subItem?.id).toBe(
      'fpc-inventory-commodity'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/farmer-products', groups)?.subItem?.id).toBe(
      'fpc-inventory-farmer-products'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/godowns', groups)?.item.id).toBe(
      'fpc-inventory'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/godowns', groups)?.subItem?.id).toBe(
      'fpc-inventory-godowns'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/godowns/store-1', groups)?.item.id).toBe(
      'fpc-inventory'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/godowns/store-1', groups)?.subItem?.id).toBe(
      'fpc-inventory-godowns'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/transfers/new', groups)?.subItem?.id).toBe(
      'fpc-inventory-transfers'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/transfers/trf-1/edit', groups)?.subItem?.id).toBe(
      'fpc-inventory-transfers'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/transfers/trf-1', groups)?.subItem?.id).toBe(
      'fpc-inventory-transfers'
    );
  });

  it('filters items by role and permissions and drops empty accordions/groups', () => {
    const restricted = makeUser(['fpc:read', 'farmer:view']);
    const groups = filterNavigationGroupsByAccess(
      NAVIGATION_CONFIG.FpcAdmin.groups,
      'FpcAdmin',
      restricted
    );

    const groupIds = groups.map((g) => g.id);
    expect(groupIds).toEqual(['fpc-overview', 'fpc-members-community-group']);
    expect(groups[1].items[0].subItems?.map((s) => s.id)).toEqual([
      'fpc-farmers',
      'fpc-shareholders',
    ]);
  });

  it('supports searching by legacy terminology and keywords', () => {
    const groups = filterNavigationGroupsByAccess(
      NAVIGATION_CONFIG.FpcAdmin.groups,
      'FpcAdmin',
      makeUser()
    );

    expect(
      filterNavigationGroupsByQuery(groups, 'buyer buy commodity')[0]?.items[0]?.subItems?.[0]?.id
    ).toBe('fpc-buyer-sales');
    expect(
      filterNavigationGroupsByQuery(groups, 'farmer order products')[0]?.items[0]?.subItems?.[0]?.id
    ).toBe('fpc-farmer-orders');
    expect(filterNavigationGroupsByQuery(groups, 'gst')[0]?.items[0]?.id).toBe('fpc-register');
    expect(filterNavigationGroupsByQuery(groups, 'profile')[0]?.items[0]?.id).toBe('fpc-dashboard');
    expect(filterNavigationGroupsByQuery(groups, 'zzzz-no-such-page')).toEqual([]);
  });

  it('resolves breadcrumbs for top-level and nested FPC Admin routes', () => {
    const groups = NAVIGATION_CONFIG.FpcAdmin.groups;

    expect(resolveBreadcrumbFromConfig('/fpc/dashboard', groups)).toEqual({
      eyebrow: 'ENTERPRISE WORKSPACE',
      trail: 'FPC Portal > Dashboard & Profile',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/farmers/f-1/finance', groups)).toEqual({
      eyebrow: 'MEMBERS & COMMUNITY',
      trail: 'FPC Portal > Farmers > Profile & Finance',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/sales/orders/ord-1/review', groups)).toEqual({
      eyebrow: 'TRADING & PROCUREMENT',
      trail: 'Selling > Commodity Sales (Buyers) > Review Order',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/procurement/input-catalogue/manage', groups)).toEqual({
      eyebrow: 'TRADING & PROCUREMENT',
      trail: 'Buying > Purchase Orders > Manage Input Catalogue',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/inventory/transfers/new', groups)).toEqual({
      eyebrow: 'INVENTORY',
      trail: 'FPC Portal > Inventory > Transfers > New Transfer',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/inventory/transfers/trf-1/edit', groups)).toEqual({
      eyebrow: 'INVENTORY',
      trail: 'FPC Portal > Inventory > Transfers > Edit Transfer',
    });
    expect(resolveBreadcrumbFromConfig('/fpc/inventory/transfers/trf-1', groups)).toEqual({
      eyebrow: 'INVENTORY',
      trail: 'FPC Portal > Inventory > Transfers > Transfer Details',
    });
  });
});
