import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';
import { MONTH_NAMES, WEEKDAY_NAMES } from './datePickerUtils';
import type { DatePickerCalendarState } from './useDatePickerCalendar';

export interface DatePickerCalendarPopupProps {
  calendar: DatePickerCalendarState;
}

export const DatePickerCalendarPopup = ({ calendar }: DatePickerCalendarPopupProps) => {
  const {
    viewYear,
    viewMonth,
    yearOptions,
    isMonthDisabled,
    isPrevMonthDisabled,
    isNextMonthDisabled,
    calendarCells,
    handleSelectDate,
    handleMonthSelectChange,
    handleYearSelectChange,
    handlePrevMonth,
    handleNextMonth,
  } = calendar;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calendar"
      className="absolute left-0 top-full mt-2 z-50 bg-white rounded-3xl border border-neutral-200/90 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.12)] p-5 w-[320px] max-w-full select-none animate-in fade-in-50 duration-150"
    >
      {/* Header Row: Prev Month Button, Direct Month & Year Selectors, Next Month Button */}
      <div className="flex items-center justify-between mb-5">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          iconOnly
          aria-label="Previous month"
          onClick={handlePrevMonth}
          disabled={isPrevMonthDisabled}
          className="rounded-full hover:bg-[#F4F6F5] text-[#0F4C36] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed w-8 h-8 min-w-8 min-h-8 border-0"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
        </Button>

        <div className="flex items-center gap-1.5">
          {/* Direct Month Selector */}
          <div className="relative inline-flex items-center">
            <select
              aria-label="Select month"
              value={viewMonth}
              onChange={handleMonthSelectChange}
              className="appearance-none bg-transparent hover:bg-[#F4F6F5] text-[#0E1B16] font-semibold text-sm sm:text-base py-1 pl-2 pr-6 rounded-lg cursor-pointer transition-colors outline-none focus:ring-1 focus:ring-brand"
            >
              {MONTH_NAMES.map((month, idx) => (
                <option key={month} value={idx} disabled={isMonthDisabled(idx, viewYear)}>
                  {month}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 absolute right-1.5 pointer-events-none" />
          </div>

          {/* Direct Year Selector */}
          <div className="relative inline-flex items-center">
            <select
              aria-label="Select year"
              value={viewYear}
              onChange={handleYearSelectChange}
              className="appearance-none bg-transparent hover:bg-[#F4F6F5] text-[#0E1B16] font-semibold text-sm sm:text-base py-1 pl-2 pr-6 rounded-lg cursor-pointer transition-colors outline-none focus:ring-1 focus:ring-brand"
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 absolute right-1.5 pointer-events-none" />
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          iconOnly
          aria-label="Next month"
          onClick={handleNextMonth}
          disabled={isNextMonthDisabled}
          className="rounded-full hover:bg-[#F4F6F5] text-[#0F4C36] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed w-8 h-8 min-w-8 min-h-8 border-0"
        >
          <ChevronRight className="w-5 h-5 stroke-[2.2]" />
        </Button>
      </div>

      {/* Weekday Row: Mo, Tu, We, Th, Fr, Sa, Su (Monday-first) */}
      <div className="grid grid-cols-7 text-center mb-3 text-xs font-normal text-neutral-400">
        {WEEKDAY_NAMES.map((dayName) => (
          <div key={dayName} className="w-9 h-6 flex items-center justify-center">
            {dayName}
          </div>
        ))}
      </div>

      {/* Days Grid: 7 columns, 6 rows (42 cells total) */}
      <div className="grid grid-cols-7 gap-y-2 text-center place-items-center">
        {calendarCells.map((cell) => (
          <button
            key={cell.dateString}
            type="button"
            disabled={cell.isDisabled}
            onClick={() => handleSelectDate(cell.date)}
            className={cn(
              "w-9 h-9 flex items-center justify-center text-sm transition-colors cursor-pointer select-none font-normal",
              // Selected state pill matching reference image (rounded-2xl)
              cell.isSelected ? "rounded-2xl" : "rounded-xl",
              // Selected: soft sage pill with deep forest green text (as shown on 19 in reference image!)
              cell.isSelected && "bg-[#EFF2F0] text-[#0F4C36] font-medium shadow-2xs",
              // Current month unselected dates
              !cell.isSelected && cell.isCurrentMonth && !cell.isDisabled && "text-neutral-800 hover:bg-[#F4F6F5]",
              // Adjacent month dates (muted gray)
              !cell.isSelected && !cell.isCurrentMonth && !cell.isDisabled && "text-neutral-400 hover:bg-[#F4F6F5]",
              // Current date indicator (if not selected)
              !cell.isSelected && cell.isToday && "ring-1 ring-neutral-300 font-medium",
              // Disabled date
              cell.isDisabled && "text-neutral-300 opacity-40 cursor-not-allowed pointer-events-none"
            )}
          >
            {cell.dayNumber}
          </button>
        ))}
      </div>
    </div>
  );
};
