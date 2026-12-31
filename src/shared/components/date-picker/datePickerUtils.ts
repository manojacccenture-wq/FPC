export type DatePickerSize = 'sm' | 'md' | 'lg';

export const datePickerSizeClasses: Record<
  DatePickerSize,
  {
    input: string;
    icon: string;
    trailingPadding: string;
  }
> = {
  sm: {
    input: "h-9 min-h-9 px-3 text-xs sm:text-sm",
    icon: "w-3.5 h-3.5 right-2.5",
    trailingPadding: "pr-9",
  },
  md: {
    input: "h-11 min-h-11 px-3.5 text-sm",
    icon: "w-4 h-4 right-3.5",
    trailingPadding: "pr-10",
  },
  lg: {
    input: "h-[52px] min-h-[52px] px-4 text-base",
    icon: "w-5 h-5 right-4",
    trailingPadding: "pr-12",
  },
};

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const WEEKDAY_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * Pure date to DD-MM-YYYY string formatter
 */
export function formatDateToDMY(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Check if two dates represent the exact same calendar day
 */
export function isSameDay(d1: Date | null, d2: Date | null): boolean {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export interface CalendarCell {
  date: Date;
  dateString: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
  isDisabled: boolean;
}

export interface BuildCalendarCellsParams {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date | null;
  today: Date;
  parsedMinDate: Date | null;
  parsedMaxDate: Date | null;
}

/** Builds the Monday-first 42-cell calendar matrix for the visible month. */
export function buildCalendarCells({
  viewYear,
  viewMonth,
  selectedDate,
  today,
  parsedMinDate,
  parsedMaxDate,
}: BuildCalendarCellsParams): CalendarCell[] {
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  // (getDay() + 6) % 7 gives: Mon = 0, Tue = 1, ..., Sun = 6
  const startColIndex = (firstDayOfMonth.getDay() + 6) % 7;

  const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells: CalendarCell[] = [];

  const pushCell = (cellDate: Date, dayNumber: number, isCurrentMonth: boolean) => {
    const isSelected = isSameDay(cellDate, selectedDate);
    const isTodayCell = isSameDay(cellDate, today);
    const isDisabled =
      (parsedMinDate ? cellDate < parsedMinDate : false) ||
      (parsedMaxDate ? cellDate > parsedMaxDate : false);

    cells.push({
      date: cellDate,
      dateString: formatDateToDMY(cellDate),
      dayNumber,
      isCurrentMonth,
      isSelected,
      isToday: isTodayCell,
      isDisabled,
    });
  };

  // 1. Leading days from previous month
  for (let i = startColIndex - 1; i >= 0; i--) {
    const dayNum = daysInPrevMonth - i;
    pushCell(new Date(viewYear, viewMonth - 1, dayNum), dayNum, false);
  }

  // 2. Days of current month
  for (let dayNum = 1; dayNum <= daysInCurrentMonth; dayNum++) {
    pushCell(new Date(viewYear, viewMonth, dayNum), dayNum, true);
  }

  // 3. Trailing days from next month to complete 42 cells (6 rows)
  const remainingCells = 42 - cells.length;
  for (let dayNum = 1; dayNum <= remainingCells; dayNum++) {
    pushCell(new Date(viewYear, viewMonth + 1, dayNum), dayNum, false);
  }

  return cells;
}
