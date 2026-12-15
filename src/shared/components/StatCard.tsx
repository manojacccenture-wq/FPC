import type { ReactNode } from 'react';
import { Card } from './Card';

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  valueClassName?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  valueClassName = 'text-slate-900',
  className = '',
}: StatCardProps) {
  return (
    <Card className={`p-4 ${className}`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className={`mt-1 text-xl font-bold tabular-nums ${valueClassName}`}>{value}</div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export interface StatCardGridProps {
  children: ReactNode;
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}

const COL_MAP = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
};

export function StatCardGrid({
  children,
  columns = 4,
  className = '',
}: StatCardGridProps) {
  return <div className={`grid gap-4 ${COL_MAP[columns]} ${className}`}>{children}</div>;
}
