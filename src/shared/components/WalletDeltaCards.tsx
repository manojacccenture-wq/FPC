import { formatIndianCurrency } from '../utils/money';

export interface WalletDeltaCardsProps {
  openingBalance: number;
  movementAmount: number;
  closingBalance: number;
  movementLabel?: string;
  direction?: 'debit' | 'credit';
  className?: string;
}

/**
 * Displays server-supplied wallet opening, movement and closing balances.
 * Never computes balances from client state.
 */
export function WalletDeltaCards({
  openingBalance,
  movementAmount,
  closingBalance,
  movementLabel = 'Wallet movement',
  direction = 'debit',
  className = '',
}: WalletDeltaCardsProps) {
  const cells = [
    { label: 'Opening balance', value: openingBalance },
    { label: movementLabel, value: direction === 'debit' ? -Math.abs(movementAmount) : Math.abs(movementAmount) },
    { label: 'Closing balance', value: closingBalance },
  ];

  return (
    <div className={`grid gap-3 sm:grid-cols-3 ${className}`}>
      {cells.map((cell) => (
        <div key={cell.label} className="rounded-xl border border-default bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-secondary">{cell.label}</p>
          <p className="mt-1 text-base font-bold text-primary">
            {formatIndianCurrency(cell.value, { stripZeroDecimals: true })}
          </p>
        </div>
      ))}
    </div>
  );
}
