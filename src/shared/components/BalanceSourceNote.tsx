import { formatIndianCurrency } from '../utils/money';

export interface BalanceSourceNoteProps {
  postedBalance: number;
  activeHolds: number;
  availableBalance: number;
  className?: string;
}

/**
 * Clarifies that farmer wallet available balance differs from posted balance because of active holds.
 */
export function BalanceSourceNote({
  postedBalance,
  activeHolds,
  availableBalance,
  className = '',
}: BalanceSourceNoteProps) {
  return (
    <div className={`rounded-xl border border-default bg-neutral-50 px-3 py-2 text-xs text-secondary ${className}`}>
      <p className="font-semibold text-primary">Wallet balance source</p>
      <p className="mt-1">
        Posted balance {formatIndianCurrency(postedBalance, { stripZeroDecimals: true })} − active holds{' '}
        {formatIndianCurrency(activeHolds, { stripZeroDecimals: true })} = available balance{' '}
        <strong className="text-primary">
          {formatIndianCurrency(availableBalance, { stripZeroDecimals: true })}
        </strong>
        .
      </p>
    </div>
  );
}
