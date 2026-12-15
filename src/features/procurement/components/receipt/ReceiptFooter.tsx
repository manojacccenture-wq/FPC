interface ReceiptFooterProps {
  fpcName: string;
}

export function ReceiptFooter({ fpcName }: ReceiptFooterProps) {
  return (
    <div className="receipt-avoid-break flex flex-wrap items-end justify-between gap-6 border-t border-default pt-4 text-[11px] text-secondary">
      <div className="space-y-0.5">
        <p className="font-semibold text-primary">Terms &amp; Conditions:</p>
        <p>1. Admin verifies and approves or rejects the request.</p>
        <p>2. Approved amount is confirmed.</p>
        <p>3. Funds are transferred using the selected payment mode.</p>
      </div>

      <div className="min-w-[190px] pt-8 text-center">
        <div className="border-t border-primary/40 pt-1.5">
          <p className="text-[11px] text-secondary">Authorized Signatory</p>
          <p className="text-xs font-bold text-primary">{fpcName || 'FPC Administrator'}</p>
        </div>
      </div>
    </div>
  );
}
