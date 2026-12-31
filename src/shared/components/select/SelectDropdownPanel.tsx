import React from 'react';
import { createPortal } from 'react-dom';
import type { RefObject } from 'react';
import { cn } from '../../utils/cn';
import type { SelectOption } from './select.types';

export interface SelectDropdownPanelProps {
  id: string;
  label?: string;
  listboxRefCallback: (node: HTMLDivElement | null) => void;
  coords: { top: number; left: number; width: number; maxHeight: number };
  searchable: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder: string;
  searchHint?: string;
  allowSearchArrowNav: boolean;
  allowClear: boolean;
  clearLabel: string;
  selectedValue: string | number | readonly string[] | undefined;
  options: SelectOption[];
  highlightedIndex: number;
  onHighlight: (index: number) => void;
  onSelect: (value: string | number) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  isLoading: boolean;
  isLoadingMore: boolean;
  loadError: string | null;
  emptyMessage: string;
  onLoadMore?: () => void;
  hasMore: boolean;
  showLoadMoreButton: boolean;
  loadMoreLabel: string;
  onRetry?: () => void;
  optionRefs: React.RefObject<(HTMLButtonElement | null)[]>;
}

export const SelectDropdownPanel = ({
  id,
  label,
  listboxRefCallback,
  coords,
  searchable,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchHint,
  allowSearchArrowNav,
  allowClear,
  clearLabel,
  selectedValue,
  options,
  highlightedIndex,
  onHighlight,
  onSelect,
  onKeyDown,
  onClose,
  triggerRef,
  isLoading,
  isLoadingMore,
  loadError,
  emptyMessage,
  onLoadMore,
  hasMore,
  showLoadMoreButton,
  loadMoreLabel,
  onRetry,
  optionRefs,
}: SelectDropdownPanelProps) => {
  if (typeof document === 'undefined') return null;

  const effectiveOptions = options;

  return createPortal(
    <div
      ref={listboxRefCallback}
      id={`${id}-listbox`}
      role="listbox"
      aria-labelledby={label ? `${id}-label` : id}
      onScroll={(e) => {
        if (!onLoadMore || !hasMore || isLoading || isLoadingMore || loadError) return;
        const el = e.currentTarget;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
          onLoadMore();
        }
      }}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: coords.width,
        maxHeight: coords.maxHeight,
        zIndex: 60,
      }}
      className={cn(
        "bg-white border border-neutral-200/90 rounded-2xl shadow-[0_10px_25px_-5px_rgba(0,0,0,0.08),0_8px_10px_-6px_rgba(0,0,0,0.04)] p-2 space-y-1 overflow-y-auto overscroll-contain touch-pan-y animate-in fade-in-50 duration-100",
        "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-200 [&::-webkit-scrollbar-thumb]:rounded-full"
      )}
    >
      {searchable && (
        <div className="sticky top-0 z-10 bg-white pb-1.5 pt-0.5">
          <input
            type="text"
            value={searchValue ?? ''}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
                triggerRef.current?.focus();
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.stopPropagation();
                if (allowSearchArrowNav) {
                  onKeyDown(e);
                }
              } else if (allowSearchArrowNav && e.key === 'Enter' && highlightedIndex >= 0 && highlightedIndex < effectiveOptions.length) {
                e.preventDefault();
                e.stopPropagation();
                const opt = effectiveOptions[highlightedIndex];
                if (opt && !opt.disabled) {
                  onSelect(opt.value);
                }
              }
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-primary placeholder:text-neutral-400 focus:border-brand focus:bg-white focus:outline-none"
          />
          {searchHint && (
            <p className="entity-lookup-hint">{searchHint}</p>
          )}
        </div>
      )}

      {allowClear && selectedValue !== '' && selectedValue !== null && selectedValue !== undefined && (
        <button
          type="button"
          onClick={() => onSelect('')}
          className="entity-lookup-clear-btn"
        >
          {clearLabel}
        </button>
      )}

      {isLoading && effectiveOptions.length === 0 ? (
        <div className="px-4 py-3 text-xs text-neutral-500 text-center font-medium">
          Loading options...
        </div>
      ) : effectiveOptions.length === 0 && !loadError ? (
        <div className="px-4 py-3 text-xs text-neutral-400 text-center font-medium">
          {emptyMessage}
        </div>
      ) : (
        effectiveOptions.map((opt, index) => {
          const isSelected = String(opt.value) === String(selectedValue);
          const isHighlighted = index === highlightedIndex;

          return (
            <button
              key={String(opt.value)}
              ref={(el) => { optionRefs.current[index] = el; }}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={opt.disabled}
              onClick={() => onSelect(opt.value)}
              onMouseEnter={() => !opt.disabled && onHighlight(index)}
              className={cn(
                "w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 flex items-center justify-between select-none min-h-[42px]",
                // Selected state: soft sage pill with deep forest green text (matching reference image)
                isSelected && "bg-[#EFF2F0] text-[#0F4C36]",
                // Default unselected state: transparent with deep forest green text, soft hover tint
                !isSelected && !opt.disabled && "bg-transparent text-[#0F4C36] hover:bg-[#F4F6F5]",
                // Keyboard navigation highlight when not selected
                !isSelected && isHighlighted && !opt.disabled && "bg-[#F4F6F5]",
                // Disabled option state
                opt.disabled && "text-neutral-400 bg-transparent cursor-not-allowed opacity-50"
              )}
            >
              {opt.description || opt.badge ? (
                <span className="entity-lookup-option-body">
                  <span className="entity-lookup-option-title-row">
                    <span className="truncate">{opt.label}</span>
                    {opt.badge && (
                      <span className="entity-lookup-option-badge">{opt.badge}</span>
                    )}
                  </span>
                  {opt.description && (
                    <span className="entity-lookup-option-description">{opt.description}</span>
                  )}
                </span>
              ) : (
                <span className="truncate">{opt.label}</span>
              )}
            </button>
          );
        })
      )}

      {isLoadingMore && (
        <div className="px-4 py-2 text-xs text-neutral-500 text-center font-medium">
          Loading more...
        </div>
      )}

      {showLoadMoreButton && onLoadMore && hasMore && !isLoading && !isLoadingMore && !loadError && (
        <button
          type="button"
          onClick={onLoadMore}
          className="entity-lookup-load-more-btn"
        >
          {loadMoreLabel}
        </button>
      )}

      {loadError && (
        <div className="px-3 py-2 text-xs text-red-600 text-center space-y-1.5">
          <p>{loadError}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-semibold text-brand underline hover:no-underline"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>,
    document.body
  );
};
