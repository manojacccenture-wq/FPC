import { cn } from '../utils/cn';

export interface StockAvailabilityLabelProps {
  availableQuantity: number;
  unit: string;
  label?: string;
  className?: string;
}

export function StockAvailabilityLabel({
  availableQuantity,
  unit,
  label = 'available',
  className,
}: StockAvailabilityLabelProps) {
  const safe = Number.isFinite(availableQuantity) ? availableQuantity : 0;
  return (
    <span className={cn('sp-stock-availability', className)}>
      {safe.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {unit} {label}
    </span>
  );
}
