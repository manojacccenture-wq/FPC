import { Badge, type BadgeVariant } from './Badge';

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  draft: 'neutral',
  submitted: 'warning',
  pending: 'warning',
  'pending approval': 'warning',
  'pending settlement': 'warning',
  'pending delivery': 'warning',
  pendingdelivery: 'warning',
  'partially received': 'warning',
  partiallyreceived: 'warning',
  received: 'success',
  cancelled: 'danger',
  confirmed: 'info',
  onhold: 'warning',
  'on hold': 'warning',
  approved: 'success',
  settled: 'success',
  paid: 'success',
  completed: 'success',
  active: 'success',
  rejected: 'danger',
  inactive: 'neutral',
  notapplicable: 'neutral',
  'not applicable': 'neutral',
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const key = (status ?? '').trim().toLowerCase();
  const variant: BadgeVariant = STATUS_VARIANT_MAP[key] ?? 'neutral';
  return (
    <Badge variant={variant} className={className}>
      {label ?? status}
    </Badge>
  );
}
