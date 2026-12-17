import { AmountInWords } from './AmountInWords';
import { MoneyValue } from './MoneyValue';

export interface TotalsCardProps {
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  amountInWords?: string;
  showAmountInWords?: boolean;
  subtotalLabel?: string;
  gstLabel?: string;
  grandTotalLabel?: string;
  className?: string;
}

export function TotalsCard({
  subtotalAmount,
  totalGstAmount,
  grandTotalAmount,
  amountInWords,
  showAmountInWords = false,
  subtotalLabel = 'Subtotal:',
  gstLabel = 'Applicable GST:',
  grandTotalLabel = 'Grand Total:',
  className,
}: TotalsCardProps) {
  return (
    <div className={className ?? 'sp-totals-grid'}>
      {showAmountInWords && amountInWords && (
        <div className="sp-amount-words-box">
          <p className="sp-amount-words-box__label">AMOUNT IN WORDS</p>
          <AmountInWords
            words={amountInWords}
            label=""
            className="mt-1 text-sm font-semibold not-italic text-brand"
          />
        </div>
      )}
      <div className="sp-totals-box">
        <div className="sp-totals-box__row">
          <span>{subtotalLabel}</span>
          <MoneyValue amount={subtotalAmount} stripZeroDecimals className="font-semibold text-primary" />
        </div>
        <div className="sp-totals-box__row">
          <span>{gstLabel}</span>
          <MoneyValue amount={totalGstAmount} stripZeroDecimals className="font-semibold text-primary" />
        </div>
        <div className="sp-totals-box__divider" />
        <div className="sp-totals-box__row sp-totals-box__row--grand">
          <span>{grandTotalLabel}</span>
          <MoneyValue amount={grandTotalAmount} stripZeroDecimals className="text-brand" />
        </div>
      </div>
    </div>
  );
}
