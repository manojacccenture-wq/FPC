import React from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';
import type { MultiSelectDropdownState } from './useMultiSelectDropdown';

export interface MultiSelectDropdownPanelProps {
  id: string;
  label?: string;
  searchable: boolean;
  emptyMessage?: React.ReactNode;
  selectedValues: string[];
  dropdown: MultiSelectDropdownState;
}

export const MultiSelectDropdownPanel = ({
  id,
  label,
  searchable,
  emptyMessage,
  selectedValues,
  dropdown,
}: MultiSelectDropdownPanelProps) => {
  if (typeof document === 'undefined') return null;

  const {
    listboxRefCallback,
    dropdownCoords,
    searchTerm,
    setSearchTerm,
    setHighlightedIndex,
    highlightedIndex,
    handleKeyDown,
    handleToggleOption,
    handleSelectAll,
    handleClearAll,
    searchInputRef,
    optionRefs,
    filteredOptions,
  } = dropdown;

  return createPortal(
    <div
      ref={listboxRefCallback}
      id={`${id}-listbox`}
      role="listbox"
      aria-multiselectable="true"
      aria-labelledby={label ? `${id}-label` : id}
      style={{
        position: 'fixed',
        top: dropdownCoords.top,
        left: dropdownCoords.left,
        width: dropdownCoords.width,
        maxHeight: dropdownCoords.maxHeight,
        zIndex: 60,
      }}
      className={cn(
        "bg-white border border-neutral-200/90 rounded-2xl shadow-[0_10px_25px_-5px_rgba(0,0,0,0.08),0_8px_10px_-6px_rgba(0,0,0,0.04)] p-2 space-y-1 overflow-y-auto overscroll-contain touch-pan-y animate-in fade-in-50 duration-100 flex flex-col",
        "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-200 [&::-webkit-scrollbar-thumb]:rounded-full"
      )}
    >
      {/* Optional Search Input & Quick Actions Bar */}
      {searchable && (
        <div className="px-2 pt-1 pb-2 border-b border-neutral-100 flex items-center gap-2 shrink-0">
          <div className="relative flex-1 flex items-center">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 pointer-events-none" />
            <input
              ref={searchInputRef}
              autoFocus
              type="text"
              value={searchTerm}
              placeholder="Search options..."
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-[#F8FAF9] focus:outline-none focus:ring-1 focus:ring-brand focus:border-brand text-primary placeholder:text-neutral-400"
            />
            {searchTerm && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                iconOnly
                onClick={() => setSearchTerm('')}
                className="absolute right-2 text-neutral-400 hover:text-neutral-600 w-5 h-5 min-w-5 min-h-5 border-0 p-0"
              >
                <X className="w-3 h-3" />
              </Button>
            )}
          </div>

          {/* Select All / Clear All Action */}
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleSelectAll}
              className="text-[#0F4C36] hover:underline cursor-pointer p-0 h-auto border-0 font-semibold text-[11px]"
            >
              All
            </Button>
            <span className="text-neutral-300">|</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleClearAll}
              className="text-neutral-500 hover:text-neutral-700 cursor-pointer p-0 h-auto border-0 font-semibold text-[11px]"
            >
              None
            </Button>
          </div>
        </div>
      )}

      {/* Options List */}
      <div
        data-multiselect-options="true"
        className="space-y-1 flex-1 min-h-0 overflow-y-auto pt-1"
      >
        {filteredOptions.length === 0 ? (
          <div className="px-4 py-4 text-xs text-neutral-500 text-center font-medium leading-relaxed">
            {emptyMessage ?? 'No matching options'}
          </div>
        ) : (
          filteredOptions.map((opt, index) => {
            const isSelected = selectedValues.includes(opt.value);
            const isHighlighted = index === highlightedIndex;
            const previousGroup = index > 0 ? filteredOptions[index - 1]?.group : undefined;
            const showGroupHeader = Boolean(opt.group && opt.group !== previousGroup);

            return (
              <React.Fragment key={opt.value}>
                {showGroupHeader && (
                  <div className="multiselect-group-header">
                    {opt.group}
                  </div>
                )}
                <button
                  ref={(el) => { optionRefs.current[index] = el; }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => handleToggleOption(opt.value)}
                  onMouseEnter={() => !opt.disabled && setHighlightedIndex(index)}
                  className={cn(
                    "w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 flex items-center justify-between select-none min-h-[42px] cursor-pointer",
                    // Selected state pill matching Select.tsx (#EFF2F0 and #0F4C36)
                    isSelected && "bg-[#EFF2F0] text-[#0F4C36]",
                    // Unselected state
                    !isSelected && !opt.disabled && "bg-transparent text-[#0F4C36] hover:bg-[#F4F6F5]",
                    // Highlighted index
                    !isSelected && isHighlighted && !opt.disabled && "bg-[#F4F6F5]",
                    // Disabled state
                    opt.disabled && "text-neutral-400 bg-transparent cursor-not-allowed opacity-50"
                  )}
                >
                  <span className="flex items-center min-w-0 pr-2">
                    <span className="truncate">{opt.label}</span>
                    {opt.badge && (
                      <span className="multiselect-option-badge shrink-0">{opt.badge}</span>
                    )}
                  </span>

                  {/* Checkbox indicator */}
                  <div
                    className={cn(
                      "w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors",
                      isSelected
                        ? "bg-[#0F4C36] border-[#0F4C36] text-white"
                        : "border-neutral-300 bg-white"
                    )}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>,
    document.body
  );
};
