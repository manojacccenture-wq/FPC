import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { parseDateString, getStartOfToday } from '../../utils/date';
import {
  buildCalendarCells,
  formatDateToDMY,
} from './datePickerUtils';

type InputValue = React.InputHTMLAttributes<HTMLInputElement>['value'];
type InputDefaultValue = React.InputHTMLAttributes<HTMLInputElement>['defaultValue'];

export interface UseDatePickerCalendarOptions {
  value?: InputValue;
  defaultValue?: InputDefaultValue;
  disabled?: boolean;
  onDateChange?: (date: Date | null, dateString?: string) => void;
  minDate?: string | Date;
  maxDate?: string | Date;
  disablePastDates?: boolean;
}

export function useDatePickerCalendar({
  value,
  defaultValue,
  disabled,
  onDateChange,
  minDate,
  maxDate,
  disablePastDates = false,
}: UseDatePickerCalendarOptions) {
  // Resolve controlled vs uncontrolled value
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue instanceof Date) return formatDateToDMY(defaultValue);
    if (defaultValue !== undefined) return String(defaultValue);
    return '';
  });
  const defaultValPrimitive = defaultValue instanceof Date ? defaultValue.getTime() : defaultValue;
  const [prevDefaultValue, setPrevDefaultValue] = useState(defaultValPrimitive);
  if (!isControlled && defaultValPrimitive !== prevDefaultValue) {
    setPrevDefaultValue(defaultValPrimitive);
    if (defaultValue !== undefined) {
      setInternalValue(defaultValue instanceof Date ? formatDateToDMY(defaultValue) : String(defaultValue));
    }
  }

  const displayValue = isControlled
    ? (value instanceof Date ? formatDateToDMY(value) : String(value ?? ''))
    : internalValue;

  // Selected date object derived from display string
  const selectedDate = useMemo(() => parseDateString(displayValue), [displayValue]);

  // Primitive timestamp comparison for selected date to prevent reference-identity instability
  const selectedTimestamp = selectedDate ? selectedDate.getTime() : null;

  // Today reference
  const today = useMemo(() => new Date(), []);

  // Calendar view year & month state
  const [viewYear, setViewYear] = useState<number>(() => {
    return selectedDate ? selectedDate.getFullYear() : today.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    return selectedDate ? selectedDate.getMonth() : today.getMonth();
  });
  const [prevSelectedTimestamp, setPrevSelectedTimestamp] = useState<number | null>(selectedTimestamp);
  if (selectedTimestamp !== prevSelectedTimestamp) {
    setPrevSelectedTimestamp(selectedTimestamp);
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }

  // Calendar popup open state
  const [isOpen, setIsOpen] = useState(false);

  // Parse minDate and maxDate
  const parsedMinDate = useMemo(() => {
    const explicitMin = minDate ? (minDate instanceof Date ? minDate : parseDateString(minDate)) : null;
    if (disablePastDates) {
      const todayStart = getStartOfToday();
      if (!explicitMin) return todayStart;
      return explicitMin > todayStart ? explicitMin : todayStart;
    }
    return explicitMin;
  }, [minDate, disablePastDates]);

  const parsedMaxDate = useMemo(() => {
    if (!maxDate) return null;
    return maxDate instanceof Date ? maxDate : parseDateString(maxDate);
  }, [maxDate]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const preventOpenOnFocusRef = useRef(false);

  // Close popup on click outside
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen]);

  // Dispatch change event to React Hook Form and parent handlers
  const emitValueChange = useCallback(
    (nextVal: string, dateObj: Date | null) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }

      const input = inputRef.current;
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value'
        )?.set;
        if (setter) {
          setter.call(input, nextVal);
        } else {
          input.value = nextVal;
        }

        const changeEvent = new Event('change', { bubbles: true });
        input.dispatchEvent(changeEvent);
      }

      if (typeof onDateChange === 'function') {
        onDateChange(dateObj, nextVal);
      }
    },
    [isControlled, onDateChange]
  );

  // Handle selecting a date cell
  const handleSelectDate = (date: Date) => {
    if (disabled) return;

    // Check bounds
    if (parsedMinDate && date < parsedMinDate) return;
    if (parsedMaxDate && date > parsedMaxDate) return;

    const formatted = formatDateToDMY(date);
    emitValueChange(formatted, date);
    setIsOpen(false);

    // Prevent programmatic focus from triggering onFocus and reopening popup
    preventOpenOnFocusRef.current = true;
    inputRef.current?.focus();
    setTimeout(() => {
      preventOpenOnFocusRef.current = false;
    }, 100);
  };

  // Dynamic available years based on minDate, maxDate, selectedDate, and current year
  const yearOptions = useMemo(() => {
    const currentYear = today.getFullYear();
    const explicitMinYear = parsedMinDate ? parsedMinDate.getFullYear() : currentYear - 75;
    const explicitMaxYear = parsedMaxDate ? parsedMaxDate.getFullYear() : currentYear + 25;

    const minYear = selectedDate ? Math.min(explicitMinYear, selectedDate.getFullYear()) : explicitMinYear;
    const maxYear = selectedDate ? Math.max(explicitMaxYear, selectedDate.getFullYear()) : explicitMaxYear;

    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y++) {
      years.push(y);
    }
    return years;
  }, [today, parsedMinDate, parsedMaxDate, selectedDate]);

  // Check if a specific month is disabled in a given year
  const isMonthDisabled = useCallback(
    (monthIndex: number, year: number): boolean => {
      if (parsedMinDate) {
        const minYear = parsedMinDate.getFullYear();
        const minMonth = parsedMinDate.getMonth();
        if (year < minYear) return true;
        if (year === minYear && monthIndex < minMonth) return true;
      }
      if (parsedMaxDate) {
        const maxYear = parsedMaxDate.getFullYear();
        const maxMonth = parsedMaxDate.getMonth();
        if (year > maxYear) return true;
        if (year === maxYear && monthIndex > maxMonth) return true;
      }
      return false;
    },
    [parsedMinDate, parsedMaxDate]
  );

  const handleYearSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextYear = Number(e.target.value);
    setViewYear(nextYear);

    // If current viewMonth is invalid in new year, automatically clamp to nearest valid month
    if (parsedMinDate && nextYear === parsedMinDate.getFullYear() && viewMonth < parsedMinDate.getMonth()) {
      setViewMonth(parsedMinDate.getMonth());
    } else if (parsedMaxDate && nextYear === parsedMaxDate.getFullYear() && viewMonth > parsedMaxDate.getMonth()) {
      setViewMonth(parsedMaxDate.getMonth());
    }
  };

  const handleMonthSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextMonth = Number(e.target.value);
    setViewMonth(nextMonth);
  };

  const isPrevMonthDisabled = useMemo(() => {
    if (!parsedMinDate) return false;
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0);
    return prevMonthLastDay < parsedMinDate;
  }, [viewYear, viewMonth, parsedMinDate]);

  const isNextMonthDisabled = useMemo(() => {
    if (!parsedMaxDate) return false;
    const nextMonthFirstDay = new Date(viewYear, viewMonth + 1, 1);
    return nextMonthFirstDay > parsedMaxDate;
  }, [viewYear, viewMonth, parsedMaxDate]);

  // Month navigation
  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewMonth((prev) => {
      if (prev === 0) {
        setViewYear((y) => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewMonth((prev) => {
      if (prev === 11) {
        setViewYear((y) => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  // Clear date
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    emitValueChange('', null);
  };

  // Build calendar matrix (Monday-first, 42 cells total)
  const calendarCells = useMemo(
    () =>
      buildCalendarCells({
        viewYear,
        viewMonth,
        selectedDate,
        today,
        parsedMinDate,
        parsedMaxDate,
      }),
    [viewYear, viewMonth, selectedDate, today, parsedMinDate, parsedMaxDate]
  );

  // Handle direct manual typing in the input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!isControlled) {
      setInternalValue(val);
    }
    const parsed = parseDateString(val);
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
    if (typeof onDateChange === 'function') {
      onDateChange(parsed, val);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'ArrowDown' && !isOpen) {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  return {
    isControlled,
    internalValue,
    setInternalValue,
    displayValue,
    viewYear,
    viewMonth,
    isOpen,
    setIsOpen,
    parsedMinDate,
    parsedMaxDate,
    yearOptions,
    isMonthDisabled,
    isPrevMonthDisabled,
    isNextMonthDisabled,
    calendarCells,
    containerRef,
    inputRef,
    preventOpenOnFocusRef,
    handleSelectDate,
    handleYearSelectChange,
    handleMonthSelectChange,
    handlePrevMonth,
    handleNextMonth,
    handleClear,
    handleInputChange,
    handleKeyDown,
  };
}

export type DatePickerCalendarState = ReturnType<typeof useDatePickerCalendar>;
