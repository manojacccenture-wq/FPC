import { cn } from '../utils/cn';
import { formatIndianNumber } from '../utils/money';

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
  return (
    <span className={cn('sp-stock-availability', className)}>
      {formatIndianNumber(availableQuantity, 3)} {unit} {label}
    </span>
  );
}
