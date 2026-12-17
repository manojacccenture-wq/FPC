import { Minus, Plus } from 'lucide-react';
import { cn } from '../utils/cn';

export interface QuantityStepperProps {
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  disabled = false,
  ariaLabel = 'Quantity',
  className,
}: QuantityStepperProps) {
  const safeValue = Number.isFinite(value) ? value : min;
  const canDecrease = !disabled && safeValue > min;
  const canIncrease = !disabled && (max === undefined || safeValue < max);

  const update = (next: number) => {
    const boundedMin = Math.max(min, next);
    const bounded = max !== undefined ? Math.min(max, boundedMin) : boundedMin;
    onChange(bounded);
  };

  return (
    <div className={cn('sp-stepper', disabled && 'sp-stepper--disabled', className)}>
      <button
        type="button"
        className="sp-stepper__btn"
        aria-label={`Decrease ${ariaLabel.toLowerCase()}`}
        disabled={!canDecrease}
        onClick={() => update(safeValue - step)}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span className="sp-stepper__value tabular-nums" aria-live="polite">
        {safeValue}
      </span>
      <button
        type="button"
        className="sp-stepper__btn"
        aria-label={`Increase ${ariaLabel.toLowerCase()}`}
        disabled={!canIncrease}
        onClick={() => update(safeValue + step)}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
