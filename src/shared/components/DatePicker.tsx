import React, { forwardRef, useId } from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { FormField } from './FormField';
import type { FieldGuidance } from '../types/fieldGuidance.types';
import { Button } from './Button';
import { datePickerSizeClasses, type DatePickerSize } from './date-picker/datePickerUtils';
import { useDatePickerCalendar } from './date-picker/useDatePickerCalendar';
import { DatePickerCalendarPopup } from './date-picker/DatePickerCalendarPopup';

export type { DatePickerSize };

export interface DatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: DatePickerSize;
  label?: string;
  /** Error text, or a boolean when the caller only needs the invalid styling. */
  error?: string | boolean;
  helperText?: string;
  guidance?: FieldGuidance;
  onDateChange?: (date: Date | null, dateString?: string) => void;
  minDate?: string | Date;
  maxDate?: string | Date;
  disablePastDates?: boolean;
  clearable?: boolean;
  trailingIcon?: React.ReactNode;
  containerClassName?: string;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(({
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
  placeholder = 'dd-mm-yyyy',
  disabled,
  value,
  defaultValue,
  onChange,
  onDateChange,
  minDate,
  maxDate,
  disablePastDates = false,
  clearable = false,
  trailingIcon,
  onBlur,
  ...props
}, ref) => {
  const generatedId = useId();
  const id = explicitId || generatedId;
  // Mirrors Select: a boolean only marks the field invalid, a string renders the message.
  const errorMessage = typeof error === 'string' ? error : undefined;
  const currentSize = datePickerSizeClasses[size];

  const calendar = useDatePickerCalendar({
    value,
    defaultValue,
    disabled: Boolean(disabled),
    onDateChange,
    minDate,
    maxDate,
    disablePastDates,
  });

  const {
    isControlled,
    internalValue,
    setInternalValue,
    displayValue,
    isOpen,
    setIsOpen,
    containerRef,
    inputRef,
    preventOpenOnFocusRef,
    handleClear,
    handleInputChange,
    handleKeyDown,
  } = calendar;

  // Sync combined ref for React Hook Form without Proxy
  const setCombinedRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
    }
    if (node && !isControlled && node.value && node.value !== internalValue) {
      setInternalValue(node.value);
    }
  };

  const datePickerElement = (
    <div ref={containerRef} className={cn("relative w-full", isOpen ? "z-30" : "z-0")}>
      <div className="relative w-full flex items-center">
        <input
          ref={setCombinedRef}
          id={id}
          name={name}
          type="text"
          disabled={disabled}
          required={required}
          value={isControlled ? displayValue : undefined}
          defaultValue={!isControlled ? (defaultValue ?? internalValue ?? '') : undefined}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-describedby={errorMessage ? `${id}-error` : helperText ? `${id}-desc` : undefined}
          onChange={(e) => {
            handleInputChange(e);
            onChange?.(e);
          }}
          onClick={() => !disabled && setIsOpen(true)}
          onFocus={() => {
            if (preventOpenOnFocusRef.current) return;
            if (!disabled) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={onBlur}
          className={cn(
            // Base input styling
            "w-full rounded-control border bg-white text-primary font-normal placeholder:text-neutral-400 transition-colors cursor-pointer",
            "outline-none appearance-none",
            currentSize.input,
            currentSize.trailingPadding,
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
          {...props}
        />

        {/* Trailing Icon (Clear button or Calendar icon) */}
        <div className="absolute right-3.5 flex items-center gap-1.5">
          {clearable && displayValue && !disabled && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              iconOnly
              aria-label="Clear date"
              onClick={handleClear}
              className="text-neutral-400 hover:text-neutral-600 transition-colors p-0.5 rounded cursor-pointer w-6 h-6 min-w-6 min-h-6 border-0"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="xs"
            iconOnly
            aria-label="Toggle calendar"
            disabled={disabled}
            onClick={() => !disabled && setIsOpen((prev) => !prev)}
            className="text-neutral-400 hover:text-neutral-600 transition-colors flex items-center justify-center cursor-pointer w-6 h-6 min-w-6 min-h-6 border-0"
          >
            {trailingIcon || <CalendarIcon className="w-4 h-4 text-neutral-400 stroke-[2]" />}
          </Button>
        </div>
      </div>

      {/* Calendar Popup Popover matching reference image media_1794495583294_9153e73c.jpg */}
      {isOpen && <DatePickerCalendarPopup calendar={calendar} />}
    </div>
  );

  if (label || error || helperText) {
    return (
      <FormField
        id={id}
        label={label}
        required={required}
        error={errorMessage}
        helperText={helperText}
        guidance={guidance}
        className={containerClassName}
      >
        {datePickerElement}
      </FormField>
    );
  }

  return datePickerElement;
});

DatePicker.displayName = 'DatePicker';
