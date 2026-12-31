import React, { forwardRef, useId, useState, useMemo, useCallback } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../utils/cn';
import { FormField } from './FormField';
import type { FieldGuidance } from '../types/fieldGuidance.types';
import {
  normalizeSelectError,
  parseSelectOptionsFromChildren,
  selectSizeClasses,
  type SelectOption,
  type SelectSize,
} from './select/select.types';
import { useSelectDropdown } from './select/useSelectDropdown';
import { SelectDropdownPanel } from './select/SelectDropdownPanel';

export type { SelectOption, SelectSize };

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: SelectSize;
  label?: string;
  error?: string | boolean;
  helperText?: string;
  guidance?: FieldGuidance;
  options?: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
  trailingIcon?: React.ReactNode;
  searchable?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchHint?: string;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  selectedOptionFallback?: SelectOption | null;
  showLoadMoreButton?: boolean;
  loadMoreLabel?: string;
  allowSearchArrowNav?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  allowClear?: boolean;
  clearLabel?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  id: explicitId,
  name,
  className,
  containerClassName,
  size = 'md',
  label,
  required,
  error,
  helperText,
  guidance,
  options = [],
  placeholder,
  disabled,
  children,
  trailingIcon,
  searchable = false,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  searchHint,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  loadError = null,
  onRetry,
  emptyMessage = 'No options available',
  selectedOptionFallback = null,
  showLoadMoreButton = false,
  loadMoreLabel = 'Load more results',
  allowSearchArrowNav = false,
  onOpenChange,
  allowClear = false,
  clearLabel = 'Clear selection',
  value,
  defaultValue,
  onChange,
  onBlur,
  ...props
}, ref) => {
  const generatedId = useId();
  const id = explicitId || generatedId;
  const currentSize = selectSizeClasses[size];

  // Merge options and parsed children (if any)
  const effectiveOptions = useMemo(() => {
    if (options && options.length > 0) return options;
    return parseSelectOptionsFromChildren(children);
  }, [options, children]);

  // Handle controlled vs uncontrolled state
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string | number>(() => {
    if (defaultValue !== undefined) return defaultValue as string | number;
    return '';
  });
  const [prevDefaultValue, setPrevDefaultValue] = useState(defaultValue);
  if (!isControlled && defaultValue !== prevDefaultValue) {
    setPrevDefaultValue(defaultValue);
    if (defaultValue !== undefined) {
      setInternalValue(defaultValue as string | number);
    }
  }

  const selectedValue = isControlled ? value : internalValue;

  // Find currently selected option, falling back to cached/prefilled option when absent from current page
  const selectedOption = useMemo(() => {
    const matched = effectiveOptions.find(opt => String(opt.value) === String(selectedValue));
    if (matched) return matched;
    if (
      selectedOptionFallback &&
      selectedValue !== '' &&
      selectedValue !== null &&
      selectedValue !== undefined &&
      String(selectedOptionFallback.value) === String(selectedValue)
    ) {
      return selectedOptionFallback;
    }
    return undefined;
  }, [effectiveOptions, selectedOptionFallback, selectedValue]);

  const {
    isOpen,
    dropdownCoords,
    highlightedIndex,
    setHighlightedIndex,
    containerRef,
    triggerRef,
    nativeSelectRef,
    optionRefs,
    setOpenState,
    toggleDropdown,
    listboxRefCallback,
    handleSelect,
    handleKeyDown,
  } = useSelectDropdown({
    disabled: Boolean(disabled),
    effectiveOptions,
    selectedValue,
    isControlled,
    setInternalValue,
    onOpenChange,
    onBlur,
  });

  // Direct ref forwarding to native select element without Proxy (avoids DOM illegal invocation)
  const setCombinedRef = useCallback((node: HTMLSelectElement | null) => {
    nativeSelectRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<HTMLSelectElement | null>).current = node;
    }
    if (node && !isControlled && node.value && node.value !== internalValue) {
      setInternalValue(node.value);
    }
  }, [nativeSelectRef, ref, isControlled, internalValue]);

  const selectElement = (
    <div ref={containerRef} className={cn("relative w-full", isOpen ? "z-30" : "z-0")}>
      {/* Hidden native select to preserve React Hook Form & standard form bindings */}
      <select
        ref={setCombinedRef}
        id={id ? `${id}-native` : undefined}
        name={name}
        value={isControlled ? (value ?? '') : undefined}
        defaultValue={!isControlled ? (defaultValue ?? internalValue ?? '') : undefined}
        disabled={disabled}
        required={required}
        aria-hidden="true"
        tabIndex={-1}
        onChange={onChange}
        onBlur={onBlur}
        onFocus={() => triggerRef.current?.focus()}
        className="sr-only pointer-events-none absolute"
        {...props}
      >
        {placeholder && (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        )}
        {allowClear && (
          <option value="">{clearLabel}</option>
        )}
        {selectedOptionFallback &&
          !effectiveOptions.some((opt) => String(opt.value) === String(selectedOptionFallback.value)) && (
            <option value={selectedOptionFallback.value} disabled={selectedOptionFallback.disabled}>
              {selectedOptionFallback.label}
            </option>
          )}
        {effectiveOptions.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Visual Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-listbox` : undefined}
        aria-invalid={!!error}
        aria-describedby={normalizeSelectError(error) ? `${id}-error` : helperText ? `${id}-desc` : undefined}
        onClick={toggleDropdown}
        onKeyDown={handleKeyDown}
        className={cn(
          // Base trigger styling
          "w-full rounded-control border bg-white font-normal appearance-none transition-colors cursor-pointer select-none text-left flex items-center justify-between",
          "outline-none",
          currentSize.select,
          // Border & focus
          "border-neutral-200 hover:border-neutral-400",
          "focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:border-transparent",
          isOpen && "border-brand ring-2 ring-brand ring-offset-2",
          // Error tokens
          normalizeSelectError(error) && "border-danger focus:ring-danger text-danger",
          // Disabled tokens
          disabled && "bg-neutral-50 text-neutral-400 border-default cursor-not-allowed",
          className
        )}
      >
        <span
          className={cn(
            "truncate block pr-2",
            !selectedOption && placeholder ? "text-neutral-400 font-normal" : "text-primary font-normal"
          )}
        >
          {selectedOption ? selectedOption.label : (placeholder || '\u00A0')}
        </span>

        <span
          className={cn(
            "absolute text-secondary pointer-events-none flex items-center justify-center shrink-0 transition-transform duration-200",
            currentSize.icon,
            isOpen && "rotate-180"
          )}
        >
          {trailingIcon || <ChevronDown className="w-full h-full stroke-[2]" />}
        </span>
      </button>

      {/* Redesigned Inner Dropdown Options Popover rendered via React Portal overlay */}
      {isOpen && (
        <SelectDropdownPanel
          id={id}
          label={label}
          listboxRefCallback={listboxRefCallback}
          coords={dropdownCoords}
          searchable={searchable}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          searchPlaceholder={searchPlaceholder}
          searchHint={searchHint}
          allowSearchArrowNav={allowSearchArrowNav}
          allowClear={allowClear}
          clearLabel={clearLabel}
          selectedValue={selectedValue}
          options={effectiveOptions}
          highlightedIndex={highlightedIndex}
          onHighlight={setHighlightedIndex}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          onClose={() => setOpenState(false)}
          triggerRef={triggerRef}
          isLoading={isLoading}
          isLoadingMore={isLoadingMore}
          loadError={loadError}
          emptyMessage={emptyMessage}
          onLoadMore={onLoadMore}
          hasMore={hasMore}
          showLoadMoreButton={showLoadMoreButton}
          loadMoreLabel={loadMoreLabel}
          onRetry={onRetry}
          optionRefs={optionRefs}
        />
      )}
    </div>
  );

  if (label || error || helperText) {
    return (
      <FormField
        id={id}
        label={label}
        required={required}
        error={normalizeSelectError(error)}
        helperText={helperText}
        guidance={guidance}
        className={containerClassName}
      >
        {selectElement}
      </FormField>
    );
  }

  return selectElement;
});

Select.displayName = "Select";
