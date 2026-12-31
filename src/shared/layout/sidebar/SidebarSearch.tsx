import React from 'react';
import { Search, X } from 'lucide-react';
import type { RefObject } from 'react';
import { Input } from '../../components';

export interface SidebarSearchProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export const SidebarSearch: React.FC<SidebarSearchProps> = ({
  searchQuery,
  onSearchChange,
  onClearSearch,
  searchInputRef,
}) => {
  return (
    <div className="sidebar-search-wrap" data-tour="sidebar-search">
      <Input
        ref={searchInputRef}
        size="sm"
        containerClassName="sidebar-search"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search pages"
        aria-label="Search pages"
        aria-keyshortcuts="Control+K Meta+K"
        leadingIcon={<Search className="sidebar-search-icon" aria-hidden="true" />}
        trailingIcon={
          searchQuery ? (
            <button
              type="button"
              onClick={onClearSearch}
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
  );
};
