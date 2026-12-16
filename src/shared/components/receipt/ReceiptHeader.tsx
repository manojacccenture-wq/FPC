import { StatusBadge } from '../StatusBadge';
import type { ReceiptHeaderModel } from './receipt.types';

interface ReceiptHeaderProps {
  header: ReceiptHeaderModel;
}

export function ReceiptHeader({ header }: ReceiptHeaderProps) {
  const companyName = header.companyName || '—';

  return (
    <div className="receipt-avoid-break flex flex-wrap items-start justify-between gap-4 border-b border-brand pb-5">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-default bg-brand-soft text-base font-bold text-brand">
          {header.logoUrl ? (
            <img
              src={header.logoUrl}
              alt={`${companyName} logo`}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span>{header.logoInitials || 'FPC'}</span>
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <h2 className="text-lg font-bold leading-snug text-brand">{companyName}</h2>
          {header.registeredOffice && (
            <p className="text-[11px] leading-relaxed text-secondary">
              Registered Office: {header.registeredOffice}
            </p>
          )}
          {header.registrationLine && (
            <p className="text-[11px] leading-relaxed text-secondary">{header.registrationLine}</p>
          )}
          {header.contactLine && (
            <p className="text-[11px] leading-relaxed text-secondary">{header.contactLine}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
        <p className="text-base font-bold uppercase tracking-wide text-brand">
          {header.documentTitle}
        </p>
        {header.documentNumberLabel && (
          <p className="text-xs font-semibold text-primary">
            {header.documentNumberLabel}: {header.documentNumber || 'Pending'}
          </p>
        )}
        {header.dates.map((date) => (
          <p key={date.label} className="text-[11px] text-secondary">
            {date.label}: {date.value}
          </p>
        ))}
        {header.status && (
          <StatusBadge
            status={header.status}
            label={header.statusLabel ?? undefined}
            className="mt-0.5"
          />
        )}
      </div>
    </div>
  );
}
