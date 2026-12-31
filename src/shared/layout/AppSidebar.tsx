import React, { useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AppSidebarMobileBackdrop } from './sidebar/AppSidebarMobileBackdrop';
import { SidebarHeader } from './sidebar/SidebarHeader';
import { SidebarNav } from './sidebar/SidebarNav';
import { SidebarSearch } from './sidebar/SidebarSearch';
import { SidebarUserFooter } from './sidebar/SidebarUserFooter';
import { useSidebarIdentity } from './sidebar/useSidebarIdentity';
import { useSidebarNavigationState } from './sidebar/useSidebarNavigationState';
import {
  filterNavigationGroupsByAccess,
  filterNavigationGroupsByQuery,
  findActiveNavigationMatch,
} from './navigationMatcher';
import type { NavigationSubItem } from './navigation.types';

export interface AppSidebarProps {
  isMobileOpen?: boolean;
  isCollapsed?: boolean;
  onCloseMobile?: () => void;
  onSignOut?: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  isMobileOpen = false,
  isCollapsed = false,
  onCloseMobile,
  onSignOut,
}) => {
  const location = useLocation();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    currentUser,
    normalizedRole,
    roleConfig,
    brandTitle,
    brandSubtitle,
    activeFpcLogoUrl,
    displayName,
    displayRole,
    userInitials,
    pendingApprovalsCount,
  } = useSidebarIdentity();

  const {
    searchQuery,
    query,
    setSearchQuery,
    isAccordionExpanded,
    handleAccordionToggle,
    clearSearch,
  } = useSidebarNavigationState({
    isCollapsed,
    isMobileOpen,
    onCloseMobile,
    pathname: location.pathname,
    searchInputRef,
  });

  const authorizedGroups = useMemo(() => {
    if (!roleConfig?.groups) return [];
    return filterNavigationGroupsByAccess(roleConfig.groups, normalizedRole, currentUser);
  }, [roleConfig, normalizedRole, currentUser]);

  const filteredGroups = useMemo(
    () => filterNavigationGroupsByQuery(authorizedGroups, searchQuery),
    [authorizedGroups, searchQuery]
  );

  const activeMatch = useMemo(
    () => findActiveNavigationMatch(location.pathname, authorizedGroups),
    [location.pathname, authorizedGroups]
  );

  const resolveSubItemBadge = (subItem: NavigationSubItem) => {
    if (subItem.dynamicBadgeKey === 'pendingApprovals') {
      return pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined;
    }
    return subItem.badge;
  };

  return (
    <>
      {isMobileOpen && <AppSidebarMobileBackdrop onCloseMobile={onCloseMobile} />}

      <aside
        className={`app-sidebar fixed md:relative inset-y-0 md:inset-auto left-0 h-full z-50 md:z-40 shrink-0 flex flex-col ${
          isCollapsed ? 'is-collapsed' : ''
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <SidebarHeader
          brandTitle={brandTitle}
          brandSubtitle={brandSubtitle}
          activeFpcLogoUrl={activeFpcLogoUrl}
          isCollapsed={isCollapsed}
          onCloseMobile={onCloseMobile}
        />

        <div className="sidebar-body">
          <SidebarSearch
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onClearSearch={clearSearch}
            searchInputRef={searchInputRef}
          />

          <SidebarNav
            groups={filteredGroups}
            pathname={location.pathname}
            isCollapsed={isCollapsed}
            searchQuery={searchQuery}
            query={query}
            activeMatch={activeMatch}
            isAccordionExpanded={isAccordionExpanded}
            onAccordionToggle={handleAccordionToggle}
            onCloseMobile={onCloseMobile}
            onClearSearch={clearSearch}
            resolveSubItemBadge={resolveSubItemBadge}
          />
        </div>

        <SidebarUserFooter
          displayName={displayName}
          displayRole={displayRole}
          userInitials={userInitials}
          onSignOut={onSignOut}
        />
      </aside>
    </>
  );
};
export default AppSidebar;
