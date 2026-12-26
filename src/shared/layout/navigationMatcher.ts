import type { CurrentUserProfile } from '../../features/auth/slices/authSlice';
import { hasAnyPermission } from '../guards/permissions';
import type {
  NavigationBreadcrumb,
  NavigationGroup,
  NavigationItem,
  NavigationRole,
  NavigationSubItem,
} from './navigation.types';

export interface ActiveNavigationMatch {
  group: NavigationGroup;
  item: NavigationItem;
  subItem?: NavigationSubItem;
  matchedLength: number;
}

const matchesPathPrefix = (pathname: string, candidate: string, exact = false): boolean => {
  if (pathname === candidate) return true;
  if (exact) return false;
  return pathname.startsWith(`${candidate}/`);
};

const getBestMatchLength = (
  pathname: string,
  path: string | undefined,
  activePaths: readonly string[] | undefined,
  matchExact = false
): number => {
  let best = -1;

  if (path && matchesPathPrefix(pathname, path, matchExact)) {
    best = Math.max(best, path.length);
  }

  if (activePaths) {
    for (const candidate of activePaths) {
      if (matchesPathPrefix(pathname, candidate, false)) {
        best = Math.max(best, candidate.length);
      }
    }
  }

  return best;
};

/**
 * Finds the best (longest-prefix) active match across all groups, standalone items,
 * and nested sub-items for a given pathname.
 */
export function findActiveNavigationMatch(
  pathname: string,
  groups: readonly NavigationGroup[]
): ActiveNavigationMatch | undefined {
  let bestMatch: ActiveNavigationMatch | undefined;

  for (const group of groups) {
    for (const item of group.items) {
      if (item.subItems && item.subItems.length > 0) {
        for (const sub of item.subItems) {
          const length = getBestMatchLength(pathname, sub.path, sub.activePaths, sub.matchExact);
          if (length > (bestMatch?.matchedLength ?? -1)) {
            bestMatch = { group, item, subItem: sub, matchedLength: length };
          }
        }

        // Allow an accordion parent to own an overview route directly.
        const parentLength = getBestMatchLength(pathname, item.path, item.activePaths, item.matchExact);
        if (parentLength > (bestMatch?.matchedLength ?? -1)) {
          bestMatch = { group, item, matchedLength: parentLength };
        }
      } else {
        const length = getBestMatchLength(pathname, item.path, item.activePaths, item.matchExact);
        if (length > (bestMatch?.matchedLength ?? -1)) {
          bestMatch = { group, item, matchedLength: length };
        }
      }
    }
  }

  return bestMatch;
}

/**
 * Finds the best active sub-item inside a single accordion item.
 */
export function findActiveSubItem(
  pathname: string,
  subItems?: readonly NavigationSubItem[]
): NavigationSubItem | undefined {
  if (!subItems || subItems.length === 0) return undefined;
  let bestSub: NavigationSubItem | undefined;
  let bestLength = -1;

  for (const sub of subItems) {
    const length = getBestMatchLength(pathname, sub.path, sub.activePaths, sub.matchExact);
    if (length > bestLength) {
      bestSub = sub;
      bestLength = length;
    }
  }

  return bestSub;
}

const isEntryAuthorized = (
  entry: Pick<NavigationItem, 'allowedRoles' | 'requiredPermissions' | 'matchAllPermissions'>,
  activeRole: NavigationRole | null,
  currentUser: CurrentUserProfile | null | undefined
): boolean => {
  if (entry.allowedRoles && entry.allowedRoles.length > 0) {
    if (!activeRole || !entry.allowedRoles.includes(activeRole)) {
      return false;
    }
  }

  if (entry.requiredPermissions && entry.requiredPermissions.length > 0) {
    if (!hasAnyPermission(currentUser, entry.requiredPermissions, entry.matchAllPermissions)) {
      return false;
    }
  }

  return true;
};

/**
 * Filters navigation groups by active role and user permissions.
 * Empty accordions and empty sections are omitted automatically.
 */
export function filterNavigationGroupsByAccess(
  groups: readonly NavigationGroup[],
  activeRole: NavigationRole | null,
  currentUser: CurrentUserProfile | null | undefined
): NavigationGroup[] {
  return groups
    .map((group) => {
      const visibleItems = group.items
        .map((item): NavigationItem | null => {
          if (!isEntryAuthorized(item, activeRole, currentUser)) {
            return null;
          }

          if (item.subItems && item.subItems.length > 0) {
            const visibleSubItems = item.subItems.filter((sub) =>
              isEntryAuthorized(sub, activeRole, currentUser)
            );
            if (visibleSubItems.length === 0) {
              return null;
            }
            return { ...item, subItems: visibleSubItems };
          }

          return item;
        })
        .filter((item): item is NavigationItem => item !== null);

      return { ...group, items: visibleItems };
    })
    .filter((group) => group.items.length > 0);
}

const matchesSearch = (
  name: string,
  keywords: readonly string[] | undefined,
  normalizedQuery: string
): boolean => {
  if (name.toLowerCase().includes(normalizedQuery)) {
    return true;
  }
  if (!keywords) return false;
  return keywords.some((kw) => kw.toLowerCase().includes(normalizedQuery));
};

/**
 * Filters already permission-filtered navigation groups against a search query,
 * matching item names, sub-item names, section labels, and configured keywords.
 */
export function filterNavigationGroupsByQuery(
  groups: readonly NavigationGroup[],
  rawQuery: string
): NavigationGroup[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return [...groups];
  }

  return groups
    .map((group) => {
      const groupMatches = Boolean(group.label?.toLowerCase().includes(query));
      const matchingItems = group.items
        .map((item): NavigationItem | null => {
          const itemMatches =
            groupMatches || matchesSearch(item.name, item.keywords, query);

          if (!item.subItems || item.subItems.length === 0) {
            return itemMatches ? item : null;
          }

          const matchingSubItems = item.subItems.filter((sub) =>
            matchesSearch(sub.name, sub.keywords, query)
          );

          if (matchingSubItems.length > 0) {
            return { ...item, subItems: matchingSubItems };
          }

          if (itemMatches) {
            return item;
          }

          return null;
        })
        .filter((item): item is NavigationItem => item !== null);

      return { ...group, items: matchingItems };
    })
    .filter((group) => group.items.length > 0);
}

/**
 * Resolves a role-aware breadcrumb from centralized navigation configuration.
 * Handles dynamic nested sub-routes cleanly without duplicating path lists in AppHeader.
 */
export function resolveBreadcrumbFromConfig(
  pathname: string,
  groups: readonly NavigationGroup[]
): NavigationBreadcrumb | undefined {
  const match = findActiveNavigationMatch(pathname, groups);
  if (!match) return undefined;

  const base = match.subItem?.breadcrumb ?? match.item.breadcrumb;
  if (!base) {
    const section = match.group.label ?? 'Workspace';
    return {
      eyebrow: section.toUpperCase(),
      trail: match.subItem
        ? `${match.item.name} > ${match.subItem.name}`
        : match.item.name,
    };
  }

  // Refine breadcrumb trail for known nested sub-pages without duplicating route trees.
  const nestedSuffix = resolveNestedBreadcrumbSuffix(pathname, match.subItem?.id ?? match.item.id);
  if (nestedSuffix) {
    return {
      eyebrow: base.eyebrow,
      trail: `${base.trail} > ${nestedSuffix}`,
    };
  }

  return base;
}

function resolveNestedBreadcrumbSuffix(pathname: string, navId: string): string | undefined {
  switch (navId) {
    case 'fpc-farmers':
      if (pathname.endsWith('/finance')) return 'Profile & Finance';
      if (pathname.endsWith('/acknowledgement')) return 'Acknowledgement';
      if (pathname !== '/fpc/farmers' && pathname.startsWith('/fpc/farmers/')) {
        return pathname.endsWith('/new') ? 'Register Farmer' : 'Farmer Details';
      }
      return undefined;
    case 'fpc-surveys':
      if (pathname !== '/fpc/surveys' && pathname.startsWith('/fpc/surveys/')) {
        return pathname.endsWith('/new') ? 'New Survey' : 'Survey Details';
      }
      return undefined;
    case 'fpc-shareholders':
      if (pathname.endsWith('/receipt')) return 'Receipt';
      if (pathname.endsWith('/certificate')) return 'Certificate';
      if (pathname !== '/fpc/shareholders' && pathname.startsWith('/fpc/shareholders/')) {
        return pathname.endsWith('/new') ? 'New Shareholder' : 'Shareholder Details';
      }
      return undefined;
    case 'fpc-inventory-transfers':
      if (pathname === '/fpc/inventory/transfers/new') return 'New Transfer';
      if (pathname.endsWith('/edit')) return 'Edit Transfer';
      if (pathname !== '/fpc/inventory/transfers' && pathname.startsWith('/fpc/inventory/transfers/')) {
        return 'Transfer Details';
      }
      return undefined;
    case 'fpc-stores':
      if (pathname.endsWith('/new')) return 'Add Store';
      if (pathname.endsWith('/edit')) return 'Edit Store';
      if (pathname !== '/fpc/stores' && pathname.startsWith('/fpc/stores/')) return 'Store Details';
      return undefined;
    case 'fpc-buyers':
      if (pathname.endsWith('/new')) return 'Add Buyer';
      if (pathname.endsWith('/edit')) return 'Edit Buyer';
      if (pathname !== '/fpc/buyers' && pathname.startsWith('/fpc/buyers/')) return 'Buyer Profile';
      return undefined;
    case 'fpc-suppliers':
      if (pathname.endsWith('/new')) return 'Add Supplier';
      if (pathname.endsWith('/edit')) return 'Edit Supplier';
      if (pathname !== '/fpc/suppliers' && pathname.startsWith('/fpc/suppliers/')) {
        return 'Supplier Profile';
      }
      return undefined;
    case 'fpc-procurement':
      if (pathname === '/fpc/procurement/new') return 'New Purchase';
      return undefined;
    case 'fpc-buyer-sales':
      if (pathname.endsWith('/review')) return 'Review Order';
      if (pathname.endsWith('/document')) return 'Sales Order Document';
      if (pathname === '/fpc/sales/orders/new') return 'New Sale';
      return undefined;
    case 'fpc-purchase-orders':
      if (pathname === '/fpc/procurement/input-catalogue/manage') return 'Manage Input Catalogue';
      if (pathname === '/fpc/procurement/input-catalogue/checkout') return 'Checkout';
      if (pathname.startsWith('/fpc/procurement/input-catalogue')) return 'Input Catalogue';
      if (
        pathname !== '/fpc/procurement/purchase-orders' &&
        pathname.startsWith('/fpc/procurement/purchase-orders/')
      ) {
        return 'Purchase Order Document';
      }
      return undefined;
    case 'fpc-farmer-orders':
      if (pathname.endsWith('/review')) return 'Review Order';
      if (pathname.endsWith('/history')) return 'Order History';
      if (pathname.endsWith('/manage')) return 'Pricing & Approvals';
      if (pathname.includes('/reversals/')) return 'Reversal Voucher';
      if (pathname.endsWith('/confirmation')) return 'Order Confirmation';
      return undefined;
    default:
      return undefined;
  }
}
