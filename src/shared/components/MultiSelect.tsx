import React, { forwardRef, useId, useState, useMemo, useCallback } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { FormField } from './FormField';
import type { FieldGuidance } from '../types/fieldGuidance.types';
import { Button } from './Button';
import { Badge } from './Badge';
import {
  multiSelectSizeClasses,
  type MultiSelectOption,
  type MultiSelectSize,
} from './multi-select/multiSelect.types';
import { useMultiSelectDropdown } from './multi-select/useMultiSelectDropdown';
import { MultiSelectDropdownPanel } from './multi-select/MultiSelectDropdownPanel';

export type { MultiSelectOption, MultiSelectSize };

export interface MultiSelectProps {
  id?: string;
  name?: string;
  className?: string;
  containerClassName?: string;
  size?: MultiSelectSize;
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  guidance?: FieldGuidance;
  options?: MultiSelectOption[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (selectedValues: string[]) => void;
  onBlur?: () => void;
  placeholder?: string;
  emptyMessage?: React.ReactNode;
  disabled?: boolean;
  searchable?: boolean;
  clearable?: boolean;
  maxSelected?: number;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

export const MultiSelect = forwardRef<HTMLInputElement, MultiSelectProps>(({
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
  value,
  defaultValue = [],
  onChange,
  onBlur,
  placeholder = 'Select options...',
  emptyMessage,
  disabled = false,
  searchable = true,
  clearable = true,
  maxSelected,
  leadingIcon,
  trailingIcon,
}, ref) => {
  const generatedId = useId();
  const id = explicitId || generatedId;
  const currentSize = multiSelectSizeClasses[size];

  // Controlled vs uncontrolled state handling
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string[]>(() => {
    return Array.isArray(defaultValue) ? defaultValue : [];
  });
  const [prevDefaultValue, setPrevDefaultValue] = useState(defaultValue);
  if (!isControlled && defaultValue !== prevDefaultValue) {
    setPrevDefaultValue(defaultValue);
    if (defaultValue !== undefined) {
      setInternalValue(Array.isArray(defaultValue) ? defaultValue : []);
    }
  }

  const selectedValues = useMemo(() => {
    return isControlled ? (Array.isArray(value) ? value : []) : internalValue;
  }, [isControlled, value, internalValue]);

  // Combine provided options and any dynamically selected values not present in options
  const effectiveOptions = useMemo(() => {
    const list = [...options];
    selectedValues.forEach((val) => {
      if (!list.some((opt) => opt.value === val)) {
        list.push({ value: val, label: val });
      }
    });
    return list;
  }, [options, selectedValues]);

  const dropdown = useMultiSelectDropdown({
    disabled,
    maxSelected,
    options: effectiveOptions,
    selectedValues,
    isControlled,
    setInternalValue,
    onChange,
    onBlur,
  });

  const {
    isOpen,
    containerRef,
    triggerRef,
    hiddenInputRef,
    toggleDropdown,
    handleKeyDown,
    handleRemoveChip,
    handleClearAll,
  } = dropdown;

  // Direct ref forwarding to hidden input for standard form and React Hook Form integration
  const setCombinedRef = useCallback((node: HTMLInputElement | null) => {
    hiddenInputRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
    }
    if (node && !isControlled && node.value) {
      try {
        const parsed = JSON.parse(node.value);
        if (Array.isArray(parsed) && JSON.stringify(parsed) !== JSON.stringify(internalValue)) {
          setInternalValue(parsed);
        }
      } catch {
        // Not JSON
      }
    }
  }, [hiddenInputRef, ref, isControlled, internalValue]);

  // Resolve selected option objects for chips
  const selectedOptions = useMemo(() => {
    return selectedValues.map((val) => {
      const found = effectiveOptions.find((opt) => opt.value === val);
      return found || { value: val, label: val };
    });
  }, [selectedValues, effectiveOptions]);

  const multiSelectElement = (
    <div ref={containerRef} className={cn("relative w-full", isOpen ? "z-30" : "z-0")}>
      {/* Hidden input to pass value into standard HTML forms & React Hook Form */}
      <input
        ref={setCombinedRef}
        id={id ? `${id}-hidden` : undefined}
        name={name}
        type="hidden"
        value={JSON.stringify(selectedValues)}
        disabled={disabled}
      />

      {/* Visual Trigger Box matching Select.tsx & reference image media_1794546557981_a2ee0978.png */}
      <div
        ref={triggerRef}
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-listbox` : undefined}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : helperText ? `${id}-desc` : undefined}
        tabIndex={disabled ? -1 : 0}
        onClick={toggleDropdown}
        onKeyDown={handleKeyDown}
        className={cn(
          // Base trigger styling matching Select.tsx
          "w-full rounded-control border bg-white font-normal transition-colors cursor-pointer select-none text-left flex items-center justify-between",
          "outline-none relative pr-10",
          currentSize.container,
          // Border & focus
          "border-neutral-200 hover:border-neutral-400",
          "focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:border-transparent",
          isOpen && "border-brand ring-2 ring-brand ring-offset-2",
          // Error tokens
          error && "border-danger focus:ring-danger text-danger",
          // Disabled tokens
          disabled && "bg-neutral-50 text-neutral-400 border-default cursor-not-allowed",
          className
        )}
      >
        {/* Leading Icon (e.g. Search icon in Business Activities) */}
        {leadingIcon && (
          <span className="shrink-0 text-secondary mr-2 flex items-center justify-center">
            {leadingIcon}
          </span>
        )}

        {/* Selected Values Pills Container matching reference image media_1794546557981_a2ee0978.png */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 py-0.5">
          {selectedOptions.length === 0 ? (
            <span className="text-neutral-400 text-sm font-normal truncate">
              {placeholder}
            </span>
          ) : (
            selectedOptions.map((opt) => (
              <Badge
                key={opt.value}
                variant="brand"
                pill
                className="gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-medium shadow-2xs transition-colors"
              >
                <span className="truncate max-w-[200px]">{opt.label}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  iconOnly
                  aria-label={`Remove ${opt.label}`}
                  disabled={disabled}
                  onClick={(e) => handleRemoveChip(e, opt.value)}
                  className="text-brand/70 hover:text-brand transition-colors p-0.5 rounded cursor-pointer flex items-center justify-center shrink-0 w-4 h-4 min-w-4 min-h-4 border-0"
                >
                  <X className="w-3.5 h-3.5 stroke-[2.2]" />
                </Button>
              </Badge>
            ))
          )}
        </div>

        {/* Trailing Icon Actions: Clear All button & ChevronDown */}
        <div className="absolute right-3.5 flex items-center gap-1.5 pointer-events-auto">
          {clearable && selectedValues.length > 0 && !disabled && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              iconOnly
              aria-label="Clear all selections"
              onClick={handleClearAll}
              className="text-neutral-400 hover:text-neutral-600 transition-colors p-0.5 rounded cursor-pointer flex items-center justify-center w-6 h-6 min-w-6 min-h-6 border-0"
            >
              <X className="w-3.5 h-3.5 stroke-[2]" />
            </Button>
          )}

          <span
            className={cn(
              "text-secondary pointer-events-none flex items-center justify-center shrink-0 transition-transform duration-200",
              currentSize.icon,
              isOpen && "rotate-180"
            )}
          >
            {trailingIcon || <ChevronDown className="w-full h-full stroke-[2]" />}
          </span>
        </div>
      </div>

      {/* Floating Dropdown Options Popover matching Select.tsx rendered via React Portal */}
      {isOpen && (
        <MultiSelectDropdownPanel
          id={id}
          label={label}
          searchable={searchable}
          emptyMessage={emptyMessage}
          selectedValues={selectedValues}
          dropdown={dropdown}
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
        error={error}
        helperText={helperText}
        guidance={guidance}
        className={containerClassName}
      >
        {multiSelectElement}
      </FormField>
    );
  }

  return multiSelectElement;
});

MultiSelect.displayName = "MultiSelect";
