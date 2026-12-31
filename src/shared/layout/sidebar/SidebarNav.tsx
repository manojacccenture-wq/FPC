import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { findActiveSubItem } from '../navigationMatcher';
import type { ActiveNavigationMatch } from '../navigationMatcher';
import type { NavigationGroup, NavigationSubItem } from '../navigation.types';

export interface SidebarNavProps {
  groups: NavigationGroup[];
  pathname: string;
  isCollapsed: boolean;
  /** Raw search text, shown in the empty-search notice. */
  searchQuery: string;
  /** Normalized (trimmed, lowercased) search query. */
  query: string;
  activeMatch?: ActiveNavigationMatch;
  isAccordionExpanded: (
    itemId: string,
    defaultOpen: boolean | undefined,
    isActive: boolean
  ) => boolean;
  onAccordionToggle: (itemId: string, currentlyOpen: boolean, isActive: boolean) => void;
  onCloseMobile?: () => void;
  onClearSearch: () => void;
  resolveSubItemBadge: (subItem: NavigationSubItem) => number | string | undefined;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  groups,
  pathname,
  isCollapsed,
  searchQuery,
  query,
  activeMatch,
  isAccordionExpanded,
  onAccordionToggle,
  onCloseMobile,
  onClearSearch,
  resolveSubItemBadge,
}) => {
  return (
    <nav className="sidebar-nav" aria-label="Primary" data-tour="sidebar-nav">
      {query && groups.length === 0 ? (
        <div className="sidebar-empty-search" role="status">
          <p>No pages match &ldquo;{searchQuery.trim()}&rdquo;.</p>
          <button
            type="button"
            className="sidebar-empty-search-clear"
            onClick={onClearSearch}
          >
            Clear search
          </button>
        </div>
      ) : (
        groups.map((group) => (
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

                const activeSubItem = findActiveSubItem(pathname, item.subItems);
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
                        onAccordionToggle(item.id, isAccordionOpen, isAccordionActive)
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
  );
};
