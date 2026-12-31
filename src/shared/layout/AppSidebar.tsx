import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Search,
  User,
  X,
} from 'lucide-react';
import { Button, Input, OrganizationSwitcher } from '../components';
import { AUTH_ROLES } from '../config/appConfig';
import { useAppDispatch, useAppSelector } from '../../app/store/hooks';
import { setSidebarCollapsed, toggleSidebar } from '../slices/uiSlice';
import { useGetFpcsQuery } from '../../features/fpc/api/fpcApi';
import { NAVIGATION_CONFIG } from './navigation.config';
import {
  filterNavigationGroupsByAccess,
  filterNavigationGroupsByQuery,
  findActiveNavigationMatch,
  findActiveSubItem,
} from './navigationMatcher';
import type { NavigationRole, NavigationSubItem } from './navigation.types';

export interface AppSidebarProps {
  isMobileOpen?: boolean;
  isCollapsed?: boolean;
  onCloseMobile?: () => void;
  onSignOut?: () => void;
}

interface LogoAvatarProps {
  url: string | null;
  alt: string;
}

interface SidebarNavigationState {
  searchQuery: string;
  openOverrides: Record<string, boolean>;
  /** Tracks active accordions explicitly collapsed while on a specific pathname. */
  collapsedActiveOnPath: Record<string, string>;
}

const LogoAvatar: React.FC<LogoAvatarProps> = ({ url, alt }) => {
  const [hasError, setHasError] = useState(false);

  if (!url || hasError) {
    return (
      <div
        className="sidebar-brand-logo flex items-center justify-center bg-white/10 rounded-full border border-white/20 text-white shrink-0 select-none"
        aria-label={alt}
      >
        <User className="w-5 h-5 text-white/90 stroke-[1.75]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      className="sidebar-brand-logo object-cover"
      onError={() => setHasError(true)}
    />
  );
};

export const AppSidebar: React.FC<AppSidebarProps> = ({
  isMobileOpen = false,
  isCollapsed = false,
  onCloseMobile,
  onSignOut,
}) => {
  const location = useLocation();
  const dispatch = useAppDispatch();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [navState, setNavState] = useState<SidebarNavigationState>({
    searchQuery: '',
    openOverrides: {},
    collapsedActiveOnPath: {},
  });

  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId);
  const activeRole = useAppSelector((state) => state.auth.activeRole);

  // Server-authoritative role configuration — never defaults blindly to TsfAdmin
  const normalizedRole: NavigationRole | null =
    activeRole === AUTH_ROLES.TSF_ADMIN || activeRole === AUTH_ROLES.FPC_ADMIN ? activeRole : null;
  const roleConfig = normalizedRole ? NAVIGATION_CONFIG[normalizedRole] : null;

  // Dynamic backend pending verification query for TSF Admin approvals badge
  const { data: fpcs = [] } = useGetFpcsQuery(undefined, {
    skip: activeRole !== AUTH_ROLES.TSF_ADMIN,
  });
  const pendingApprovalsCount = useMemo(() => {
    if (activeRole !== AUTH_ROLES.TSF_ADMIN || !fpcs) return 0;
    return fpcs.filter((f) => f.statusLabel === 'Pending Review').length;
  }, [activeRole, fpcs]);

  const currentActiveFpcId = activeFpcId || currentUser?.activeFpcId;
  const activeMembership = useMemo(
    () => currentUser?.memberships?.find((m) => m.fpcId === currentActiveFpcId),
    [currentUser?.memberships, currentActiveFpcId]
  );

  const brandTitle = useMemo(() => {
    if (currentUser?.workspaceTitle) return currentUser.workspaceTitle;
    if (roleConfig?.branding.brandTitle) return roleConfig.branding.brandTitle;
    if (activeRole === AUTH_ROLES.TSF_ADMIN) return 'TSF Administration';
    if (activeRole === AUTH_ROLES.FPC_ADMIN) return 'FPC Portal';
    return 'Portal';
  }, [currentUser, roleConfig, activeRole]);

  const brandSubtitle = useMemo(() => {
    if (activeRole === AUTH_ROLES.TSF_ADMIN) {
      if (currentActiveFpcId || currentUser?.activeFpcName) {
        return (
          currentUser?.activeFpcName ||
          activeMembership?.fpcName ||
          currentUser?.organizationName ||
          'Active Workspace'
        );
      }
      return (
        currentUser?.organizationName ||
        roleConfig?.branding.defaultOrganization ||
        'Tata Steel Foundation'
      );
    }

    return (
      currentUser?.activeFpcName ||
      activeMembership?.fpcName ||
      currentUser?.organizationName ||
      'No Active Organization'
    );
  }, [
    activeRole,
    currentActiveFpcId,
    currentUser?.activeFpcName,
    currentUser?.organizationName,
    activeMembership?.fpcName,
    roleConfig?.branding.defaultOrganization,
  ]);

  const activeFpcLogoUrl = useMemo(
    () => activeMembership?.logoUrl || currentUser?.activeFpcLogoUrl || null,
    [activeMembership?.logoUrl, currentUser?.activeFpcLogoUrl]
  );

  const displayName = currentUser?.fullName?.trim() || '';

  const displayRole = useMemo(() => {
    if (activeMembership?.roleName) return activeMembership.roleName;
    if (activeRole === AUTH_ROLES.TSF_ADMIN) return 'TSF Central Admin';
    if (activeRole === AUTH_ROLES.FPC_ADMIN) return 'FPC Administrator';
    return currentUser?.activeRoleCode || '';
  }, [activeMembership?.roleName, activeRole, currentUser?.activeRoleCode]);

  const userInitials = useMemo(() => {
    if (!displayName) return '--';
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [displayName]);

  // Global Ctrl+K / Cmd+K shortcut to focus sidebar search, and Escape to clear/close.
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (isCollapsed) {
          dispatch(setSidebarCollapsed(false));
          window.requestAnimationFrame(() => searchInputRef.current?.focus());
        } else {
          searchInputRef.current?.focus();
        }
        return;
      }

      if (event.key === 'Escape') {
        if (navState.searchQuery) {
          setNavState((prev) => ({ ...prev, searchQuery: '' }));
          if (document.activeElement === searchInputRef.current) {
            searchInputRef.current?.blur();
          }
          return;
        }
        if (isMobileOpen && onCloseMobile) {
          onCloseMobile();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [dispatch, isCollapsed, isMobileOpen, navState.searchQuery, onCloseMobile]);

  const authorizedGroups = useMemo(() => {
    if (!roleConfig?.groups) return [];
    return filterNavigationGroupsByAccess(roleConfig.groups, normalizedRole, currentUser);
  }, [roleConfig, normalizedRole, currentUser]);

  const filteredGroups = useMemo(
    () => filterNavigationGroupsByQuery(authorizedGroups, navState.searchQuery),
    [authorizedGroups, navState.searchQuery]
  );

  const activeMatch = useMemo(
    () => findActiveNavigationMatch(location.pathname, authorizedGroups),
    [location.pathname, authorizedGroups]
  );

  const query = navState.searchQuery.trim().toLowerCase();

  const isAccordionExpanded = (itemId: string, defaultOpen: boolean | undefined, isActive: boolean): boolean => {
    if (query) return true;
    if (isActive && navState.collapsedActiveOnPath[itemId] !== location.pathname) {
      return true;
    }
    if (itemId in navState.openOverrides) {
      return navState.openOverrides[itemId];
    }
    return Boolean(defaultOpen);
  };

  const handleAccordionToggle = (itemId: string, currentlyOpen: boolean, isActive: boolean) => {
    if (isCollapsed) {
      dispatch(setSidebarCollapsed(false));
      setNavState((prev) => {
        const nextCollapsed = { ...prev.collapsedActiveOnPath };
        delete nextCollapsed[itemId];
        return {
          ...prev,
          openOverrides: { ...prev.openOverrides, [itemId]: true },
          collapsedActiveOnPath: nextCollapsed,
        };
      });
      return;
    }

    const nextOpen = !currentlyOpen;
    setNavState((prev) => {
      const nextCollapsed = { ...prev.collapsedActiveOnPath };
      if (isActive && !nextOpen) {
        nextCollapsed[itemId] = location.pathname;
      } else {
        delete nextCollapsed[itemId];
      }
      return {
        ...prev,
        openOverrides: { ...prev.openOverrides, [itemId]: nextOpen },
        collapsedActiveOnPath: nextCollapsed,
      };
    });
  };

  const resolveSubItemBadge = (subItem: NavigationSubItem) => {
    if (subItem.dynamicBadgeKey === 'pendingApprovals') {
      return pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined;
    }
    return subItem.badge;
  };

  const clearSearch = () => {
    setNavState((prev) => ({ ...prev, searchQuery: '' }));
    searchInputRef.current?.focus();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-xs transition-opacity"
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar fixed md:relative inset-y-0 md:inset-auto left-0 h-full z-50 md:z-40 shrink-0 flex flex-col ${
          isCollapsed ? 'is-collapsed' : ''
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <LogoAvatar
              key={activeFpcLogoUrl ?? 'no-logo'}
              url={activeFpcLogoUrl}
              alt={brandSubtitle || brandTitle}
            />
            <div className="sidebar-brand-text">
              <h1 className="sidebar-brand-title">{brandTitle}</h1>
              <OrganizationSwitcher isCollapsed={isCollapsed} />
            </div>
          </div>

          <Button
            variant="ghost"
            size="xs"
            iconOnly
            className="sidebar-toggle hidden md:inline-flex"
            onClick={() => dispatch(toggleSidebar())}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronRight className="w-4 h-4 stroke-[1.75]" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            iconOnly
            onClick={onCloseMobile}
            className="md:hidden p-1 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-surface w-8 h-8 shrink-0"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="sidebar-body">
          <div className="sidebar-search-wrap" data-tour="sidebar-search">
            <Input
              ref={searchInputRef}
              size="sm"
              containerClassName="sidebar-search"
              value={navState.searchQuery}
              onChange={(e) =>
                setNavState((prev) => ({ ...prev, searchQuery: e.target.value }))
              }
              placeholder="Search pages"
              aria-label="Search pages"
              aria-keyshortcuts="Control+K Meta+K"
              leadingIcon={<Search className="sidebar-search-icon" aria-hidden="true" />}
              trailingIcon={
                navState.searchQuery ? (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="pointer-events-auto text-secondary hover:text-primary cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="sidebar-search-hint" aria-hidden="true">⌘K</span>
                )
              }
            />
          </div>

          <nav className="sidebar-nav" aria-label="Primary" data-tour="sidebar-nav">
            {query && filteredGroups.length === 0 ? (
              <div className="sidebar-empty-search" role="status">
                <p>No pages match &ldquo;{navState.searchQuery.trim()}&rdquo;.</p>
                <button
                  type="button"
                  className="sidebar-empty-search-clear"
                  onClick={clearSearch}
                >
                  Clear search
                </button>
              </div>
            ) : (
              filteredGroups.map((group) => (
                <React.Fragment key={group.id}>
                  {group.label && <p className="sidebar-section-label">{group.label}</p>}
                  <ul className="sidebar-menu">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);

                      if (!hasSubItems && item.path) {
                        const isItemActive =
                          !activeMatch?.subItem && activeMatch?.item.id === item.id;
                        return (
                          <li key={item.id}>
                            <Link
                              to={item.path}
                              data-tour={`nav-${item.id}`}
                              onClick={() => onCloseMobile && onCloseMobile()}
                              aria-label={isCollapsed ? item.name : undefined}
                              aria-current={isItemActive ? 'page' : undefined}
                              className={`sidebar-link${isItemActive ? ' is-active' : ''}`}
                            >
                              <Icon className="sidebar-link-icon" aria-hidden="true" />
                              <span className="sidebar-link-label">{item.name}</span>
                              <span className="sidebar-tooltip" role="tooltip" aria-hidden="true">
                                <span className="sidebar-tooltip-title">{item.name}</span>
                                <span className="sidebar-tooltip-subtitle">
                                  {group.label || 'Workspace'}
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                      }

                      const activeSubItem = findActiveSubItem(location.pathname, item.subItems);
                      const isAccordionActive =
                        Boolean(activeSubItem) || activeMatch?.item.id === item.id;
                      const isAccordionOpen = isAccordionExpanded(
                        item.id,
                        item.defaultOpen,
                        isAccordionActive
                      );
                      const submenuId = `sidebar-submenu-${item.id}`;

                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() =>
                              handleAccordionToggle(item.id, isAccordionOpen, isAccordionActive)
                            }
                            aria-label={
                              isCollapsed ? activeSubItem?.name || item.name : undefined
                            }
                            aria-expanded={isAccordionOpen}
                            aria-controls={submenuId}
                            className={`sidebar-link sidebar-accordion${
                              isAccordionActive ? ' has-active-route' : ''
                            }${
                              activeMatch?.item.id === item.id && !activeMatch.subItem
                                ? ' is-active'
                                : ''
                            }`}
                          >
                            <Icon className="sidebar-link-icon" aria-hidden="true" />
                            <span className="sidebar-link-label">{item.name}</span>
                            <ChevronDown
                              className={`sidebar-accordion-chevron${
                                isAccordionOpen ? '' : ' is-collapsed'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="sidebar-tooltip" role="tooltip" aria-hidden="true">
                              <span className="sidebar-tooltip-title">
                                {activeSubItem?.name || item.name}
                              </span>
                              <span className="sidebar-tooltip-subtitle">
                                {activeSubItem ? item.name : group.label || 'Workspace'}
                              </span>
                            </span>
                          </button>

                          {isAccordionOpen && item.subItems && (
                            <div id={submenuId} className="sidebar-submenu">
                              {item.subItems.map((sub) => {
                                const badgeValue = resolveSubItemBadge(sub);
                                const isSubActive = activeSubItem?.id === sub.id;
                                return (
                                  <Link
                                    key={sub.id}
                                    to={sub.path}
                                    data-tour={`nav-${sub.id}`}
                                    onClick={() => onCloseMobile && onCloseMobile()}
                                    aria-current={isSubActive ? 'page' : undefined}
                                    title={isCollapsed ? sub.name : undefined}
                                    className={`sidebar-sublink${isSubActive ? ' is-active' : ''}${
                                      badgeValue ? ' has-badge' : ''
                                    }`}
                                  >
                                    <span className="sidebar-link-label">{sub.name}</span>
                                    {badgeValue !== undefined && badgeValue !== null ? (
                                      <span className="sidebar-badge">{badgeValue}</span>
                                    ) : null}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </React.Fragment>
              ))
            )}
          </nav>
        </div>

        <div className="sidebar-footer" data-tour="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar" title={displayName}>
              {userInitials}
            </div>
            <div className="sidebar-user-text">
              <p className="sidebar-user-name" title={displayName}>{displayName}</p>
              <span className="sidebar-user-role">{displayRole}</span>
            </div>
            {onSignOut && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                iconOnly
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="shrink-0 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-surface cursor-pointer transition-colors w-8 h-8"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
export default AppSidebar;
