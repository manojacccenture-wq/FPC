import { StatusBadge } from '../../../../shared/components';
import type { FarmerDocumentLetterhead } from '../../../farmers/types/farmerRegistrationDocument.types';
import type { PurchaseVoucherDetailDto } from '../../types/procurement.types';

interface ReceiptHeaderProps {
  voucher: PurchaseVoucherDetailDto;
  letterhead: FarmerDocumentLetterhead;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function ReceiptHeader({ voucher, letterhead }: ReceiptHeaderProps) {
  const companyName = voucher.fpcName || letterhead.fpcName || '—';
  const registeredOffice =
    voucher.fpcAddress || letterhead.addressLines.join(', ') || null;
  const registrationLine = [
    voucher.fpcCin ? `CIN: ${voucher.fpcCin}` : null,
    voucher.fpcGstin ? `GSTIN: ${voucher.fpcGstin}` : null,
    voucher.fpcPan ? `PAN: ${voucher.fpcPan}` : null,
  ]
    .filter(Boolean)
    .join(' | ');
  const contactLine =
    [
      voucher.fpcEmail ? `Email: ${voucher.fpcEmail}` : null,
      voucher.fpcPhone ? `Tel: ${voucher.fpcPhone}` : null,
    ]
      .filter(Boolean)
      .join(' | ') || letterhead.contactLine;

  return (
    <div className="receipt-avoid-break flex flex-wrap items-start justify-between gap-4 border-b border-brand pb-5">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-default bg-brand-soft text-base font-bold text-brand">
          {letterhead.logoUrl ? (
            <img
              src={letterhead.logoUrl}
              alt={`${companyName} logo`}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span>{letterhead.initials || 'FPC'}</span>
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <h2 className="text-lg font-bold leading-snug text-brand">{companyName}</h2>
          {registeredOffice && (
            <p className="text-[11px] leading-relaxed text-secondary">
              Registered Office: {registeredOffice}
            </p>
          )}
          {registrationLine && (
            <p className="text-[11px] leading-relaxed text-secondary">{registrationLine}</p>
          )}
          {contactLine && (
            <p className="text-[11px] leading-relaxed text-secondary">{contactLine}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
        <p className="text-base font-bold uppercase tracking-wide text-brand">
          PRODUCE PURCHASE RECEIPT
        </p>
        <p className="text-xs font-semibold text-primary">
          Voucher No: {voucher.voucherNumber || 'Pending'}
        </p>
        <p className="text-[11px] text-secondary">
          Date: {formatDisplayDate(voucher.purchaseDate)}
        </p>
        <StatusBadge status={voucher.status} className="mt-0.5" />
      </div>
    </div>
  );
}
