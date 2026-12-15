import { formatIndianCurrency } from '../utils/money';

export interface MoneyValueProps {
  amount: number;
  stripZeroDecimals?: boolean;
  className?: string;
}

export function MoneyValue({
  amount,
  stripZeroDecimals = false,
  className = '',
}: MoneyValueProps) {
  return (
    <span className={`tabular-nums ${className}`}>
      {formatIndianCurrency(amount, { stripZeroDecimals })}
    </span>
  );
}
