import type { ReactNode } from 'react';
import { Card } from './Card';

export type StatCardTone = 'default' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  valueClassName?: string;
  className?: string;
  icon?: ReactNode;
  tone?: StatCardTone;
}

const TONE_VALUE_CLASS: Record<StatCardTone, string | undefined> = {
  default: undefined,
  brand: 'text-brand',
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-rose-700',
  info: 'text-sky-700',
};

export function StatCard({
  label,
  value,
  hint,
  valueClassName,
  className = '',
  icon,
  tone,
}: StatCardProps) {
  const resolvedValueClassName = valueClassName ?? TONE_VALUE_CLASS[tone ?? 'default'] ?? 'text-slate-900';

  if (icon) {
    return (
      <Card className={`p-4 ${className}`}>
        <div className="profile-metric">
          <div className="profile-metric__head">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <span
              className={`profile-metric__icon profile-metric__icon--${tone ?? 'default'}`}
              aria-hidden="true"
            >
              {icon}
            </span>
          </div>
          <div>
            <div className={`text-xl font-bold tabular-nums ${resolvedValueClassName}`}>{value}</div>
            {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`p-4 ${className}`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className={`mt-1 text-xl font-bold tabular-nums ${resolvedValueClassName}`}>{value}</div>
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
