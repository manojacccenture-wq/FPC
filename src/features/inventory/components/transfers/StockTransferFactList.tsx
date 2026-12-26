import type { ReactNode } from 'react';
import { cn } from '../../../../shared/utils/cn';

export interface StockTransferFact {
  label: string;
  value: ReactNode;
}

interface StockTransferFactListProps {
  facts: readonly StockTransferFact[];
  className?: string;
}

export function StockTransferFactList({ facts, className }: StockTransferFactListProps) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2', className)}>
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0">
          <dt className="text-[11px] font-semibold text-secondary">{fact.label}</dt>
          <dd className="mt-1 break-words text-[13px] font-medium leading-snug text-primary">
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
