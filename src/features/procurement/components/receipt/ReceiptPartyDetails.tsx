import type { FarmerDocumentLetterhead } from '../../../farmers/types/farmerRegistrationDocument.types';
import type { PurchaseVoucherDetailDto } from '../../types/procurement.types';

interface ReceiptPartyDetailsProps {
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

export function ReceiptPartyDetails({ voucher, letterhead }: ReceiptPartyDetailsProps) {
  const companyName = voucher.fpcName || letterhead.fpcName || '—';
  const fpcAddress = voucher.fpcAddress || letterhead.addressLines.join(', ') || '—';

  const uniqueGodowns = Array.from(
    new Set(voucher.lines.map((l) => `${l.storeName} (${l.storeCode})`))
  );
  const godownLabel =
    uniqueGodowns.length === 0
      ? '—'
      : uniqueGodowns.length === 1
      ? uniqueGodowns[0]
      : uniqueGodowns.length <= 2
      ? uniqueGodowns.join(', ')
      : `Multiple godowns (${uniqueGodowns.length})`;

  const bankSummary = voucher.farmerMaskedAccount
    ? `${voucher.farmerBankName ? `${voucher.farmerBankName} · ` : ''}A/C ${voucher.farmerMaskedAccount}${
        voucher.farmerIfsc ? ` (IFSC: ${voucher.farmerIfsc})` : ''
      }`
    : null;

  return (
    <div className="receipt-avoid-break grid grid-cols-1 gap-5 rounded-xl border border-default bg-neutral-50/80 p-4 md:grid-cols-2">
      {/* Left: Seller / Farmer Details */}
      <div className="space-y-1 text-xs">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
          Seller / Farmer Details
        </p>
        <p className="pb-1 text-sm font-bold text-primary">{voucher.farmerName}</p>
        <p className="text-secondary">
          Farmer ID: <span className="font-medium text-primary">{voucher.farmerMemberCode}</span>
        </p>
        <p className="text-secondary">
          Address: <span className="text-primary">{voucher.farmerAddress || '—'}</span>
        </p>
        <p className="text-secondary">
          Contact No: <span className="text-primary">{voucher.farmerMobile || '—'}</span>
        </p>
        {bankSummary && (
          <p className="pt-0.5 text-secondary">
            Bank &amp; DBT: <span className="text-primary">{bankSummary}</span>
          </p>
        )}
      </div>

      {/* Right: Buyer / Purchaser (FPC) Details */}
      <div className="space-y-1 text-xs">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
          Buyer / Purchaser (FPC) Details
        </p>
        <p className="text-secondary">
          Purchaser: <span className="font-semibold text-primary">{companyName}</span>
        </p>
        <p className="text-secondary">
          CIN / Reg No: <span className="font-medium text-primary">{voucher.fpcCin || '—'}</span>
        </p>
        <p className="text-secondary">
          Office Address: <span className="text-primary">{fpcAddress}</span>
        </p>
        <p className="text-secondary">
          Receiving Godown: <span className="font-medium text-primary">{godownLabel}</span>
        </p>
        <p className="text-secondary">
          Business Flow:{' '}
          <span className="font-medium text-primary">
            Farmer &rarr; FPC (Procurement - INWARD)
          </span>
        </p>
        <p className="pt-1 text-xs font-bold text-brand">
          {formatDisplayDate(voucher.purchaseDate)}
        </p>
      </div>
    </div>
  );
}
