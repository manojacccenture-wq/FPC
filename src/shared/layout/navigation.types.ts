import type { LucideIcon } from 'lucide-react';

export type NavigationRole = 'TsfAdmin' | 'FpcAdmin';

export interface NavigationBreadcrumb {
  eyebrow: string;
  trail: string;
}

export interface NavigationSubItem {
  id: string;
  name: string;
  path: string;
  activePaths?: string[];
  /** When true, only exact `path` (plus explicit `activePaths`) marks this item active. */
  matchExact?: boolean;
  /** Alternative search keywords (e.g. legacy labels or workflow terms). */
  keywords?: readonly string[];
  /** Optional role restriction aligned with route guards. */
  allowedRoles?: readonly NavigationRole[];
  /** Optional permission requirement aligned with route PermissionGuard. */
  requiredPermissions?: readonly string[];
  matchAllPermissions?: boolean;
  breadcrumb?: NavigationBreadcrumb;
  badge?: number | string;
  badgeTone?: 'default' | 'brand' | 'danger';
  dynamicBadgeKey?: 'pendingApprovals';
}

export interface NavigationItem {
  id: string;
  name: string;
  path?: string;
  activePaths?: string[];
  matchExact?: boolean;
  keywords?: readonly string[];
  allowedRoles?: readonly NavigationRole[];
  requiredPermissions?: readonly string[];
  matchAllPermissions?: boolean;
  breadcrumb?: NavigationBreadcrumb;
  icon: LucideIcon;
  badge?: number | string;
  subItems?: NavigationSubItem[];
  defaultOpen?: boolean;
}

export interface NavigationGroup {
  id: string;
  label?: string;
  items: NavigationItem[];
}

export interface RoleBrandingConfig {
  brandTitle: string;
  brandSubtitleDefault?: string;
  defaultOrganization?: string;
  brandLogoAlt: string;
}

export interface RoleNavigationConfig {
  branding: RoleBrandingConfig;
  groups: NavigationGroup[];
}
