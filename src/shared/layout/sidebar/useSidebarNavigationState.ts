import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { useAppDispatch } from '../../../app/store/hooks';
import { setSidebarCollapsed } from '../../slices/uiSlice';

export interface SidebarNavigationState {
  searchQuery: string;
  openOverrides: Record<string, boolean>;
  /** Tracks active accordions explicitly collapsed while on a specific pathname. */
  collapsedActiveOnPath: Record<string, string>;
}

export interface UseSidebarNavigationStateOptions {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile?: () => void;
  pathname: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export function useSidebarNavigationState({
  isCollapsed,
  isMobileOpen,
  onCloseMobile,
  pathname,
  searchInputRef,
}: UseSidebarNavigationStateOptions) {
  const dispatch = useAppDispatch();

  const [navState, setNavState] = useState<SidebarNavigationState>({
    searchQuery: '',
    openOverrides: {},
    collapsedActiveOnPath: {},
  });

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
  }, [dispatch, isCollapsed, isMobileOpen, navState.searchQuery, onCloseMobile, searchInputRef]);

  const query = navState.searchQuery.trim().toLowerCase();

  const setSearchQuery = (value: string) => {
    setNavState((prev) => ({ ...prev, searchQuery: value }));
  };

  const isAccordionExpanded = (
    itemId: string,
    defaultOpen: boolean | undefined,
    isActive: boolean
  ): boolean => {
    if (query) return true;
    if (isActive && navState.collapsedActiveOnPath[itemId] !== pathname) {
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
        nextCollapsed[itemId] = pathname;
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

  const clearSearch = () => {
    setNavState((prev) => ({ ...prev, searchQuery: '' }));
    searchInputRef.current?.focus();
  };

  return {
    searchQuery: navState.searchQuery,
    query,
    setSearchQuery,
    isAccordionExpanded,
    handleAccordionToggle,
    clearSearch,
  };
}
