import { cn } from '../utils/cn';

export interface FilterPillOption<T extends string = string> {
  value: T;
  label: string;
}

export interface FilterPillsProps<T extends string = string> {
  options: ReadonlyArray<FilterPillOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function FilterPills<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel = 'Filters',
  className,
}: FilterPillsProps<T>) {
  return (
    <div className={cn('sp-filter-pills', className)} role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={cn('sp-pill', isActive && 'sp-pill--active')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
