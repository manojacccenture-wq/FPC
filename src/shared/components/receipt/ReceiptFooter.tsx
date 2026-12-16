import type { ReceiptFooterModel } from './receipt.types';

interface ReceiptFooterProps {
  footer: ReceiptFooterModel;
}

export function ReceiptFooter({ footer }: ReceiptFooterProps) {
  const signatoryRole = footer.signatoryRole || 'Authorized Signatory';

  return (
    <div className="receipt-avoid-break flex flex-wrap items-end justify-between gap-6 border-t border-default pt-4 text-[11px] text-secondary">
      <div className="space-y-0.5">
        <p className="font-semibold text-primary">{footer.termsTitle}</p>
        {footer.terms.map((term) => (
          <p key={term}>{term}</p>
        ))}
      </div>

      <div className="min-w-[190px] pt-8 text-center">
        <div className="border-t border-primary/40 pt-1.5">
          <p className="text-[11px] text-secondary">{signatoryRole}</p>
          <p className="text-xs font-bold text-primary">
            {footer.signatoryName || 'FPC Administrator'}
          </p>
        </div>
      </div>
    </div>
  );
}
