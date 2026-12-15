import { Alert, AmountInWords, MoneyValue } from '../../../../shared/components';
import type { PurchaseVoucherDetailDto } from '../../types/procurement.types';

interface ReceiptTotalsAndPaymentProps {
  voucher: PurchaseVoucherDetailDto;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  FarmerWallet: 'Farmer wallet',
  Cash: 'Cash',
  BankTransfer: 'Bank transfer',
};

export function ReceiptTotalsAndPayment({ voucher }: ReceiptTotalsAndPaymentProps) {
  const isApproved = voucher.status === 'Approved';
  const isRejected = voucher.status === 'Rejected';
  const isWalletAutoSettled = isApproved && voucher.paymentMethod === 'FarmerWallet';
  const isSettled = voucher.settlementStatus === 'Settled' || isWalletAutoSettled;

  const paymentMethodLabel = PAYMENT_METHOD_LABELS[voucher.paymentMethod] ?? voucher.paymentMethod;

  const calloutVariant = isRejected ? 'danger' : isSettled ? 'success' : 'warning';
  const calloutTitle = isRejected
    ? 'Voucher rejected'
    : isWalletAutoSettled
    ? 'Credited to farmer wallet'
    : isSettled
    ? `Settled via ${paymentMethodLabel}`
    : isApproved
    ? 'Settlement pending'
    : 'Payment pending';
  const calloutBody = isRejected
    ? voucher.rejectionRemarks || 'This produce purchase voucher was rejected.'
    : isWalletAutoSettled
    ? `Approved amount has been credited to the farmer wallet.`
    : isSettled
    ? `Payment recorded on ${voucher.settlement?.settlementDate ?? voucher.purchaseDate}${
        voucher.settlement?.utrReferenceNumber
          ? ` (UTR: ${voucher.settlement.utrReferenceNumber})`
          : ''
      }.`
    : isApproved
    ? `Approved for ${paymentMethodLabel.toLowerCase()}. Record settlement separately from the approval queue.`
    : `Produce purchase entry submitted for review. Payment proceeds upon administrative approval.`;

  return (
    <div className="receipt-avoid-break grid grid-cols-1 gap-4 md:grid-cols-12">
      {/* Left: Amount in Words + Payment Status Callout */}
      <div className="space-y-3 md:col-span-7">
        <div className="rounded-xl border border-default bg-neutral-50 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
            Amount in words
          </p>
          <AmountInWords
            words={voucher.amountInWords}
            label=""
            className="mt-1 text-sm font-bold not-italic text-brand"
          />
        </div>

        <Alert tone={calloutVariant} variant="bordered">
          <p className="text-xs font-semibold">{calloutTitle}</p>
          <p className="mt-0.5 text-xs">{calloutBody}</p>
        </Alert>
      </div>

      {/* Right: Financial Summary Box */}
      <div className="flex flex-col justify-center rounded-xl border border-default bg-neutral-50/80 px-5 py-4 md:col-span-5">
        <div className="flex items-center justify-between text-sm text-secondary">
          <span>Subtotal:</span>
          <MoneyValue amount={voucher.subtotalAmount} className="font-semibold text-brand" />
        </div>
        <div className="mt-2 flex items-center justify-between text-sm text-secondary">
          <span>Applicable GST:</span>
          <MoneyValue amount={voucher.totalGstAmount} className="font-semibold text-brand" />
        </div>
        <div className="my-3 border-t border-brand/40" />
        <div className="flex items-center justify-between text-base font-bold text-primary">
          <span>Grand Total:</span>
          <MoneyValue amount={voucher.grandTotalAmount} className="text-lg font-bold text-brand" />
        </div>
      </div>
    </div>
  );
}
