import {
  Alert,
  BalanceSourceNote,
  Input,
  NumberedSectionCard,
  SegmentedChoice,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type {
  FarmerPurchaseQuoteDto,
  FarmerSalePaymentMethod,
} from '../../types/farmerPurchase.types';

const PAYMENT_OPTIONS: ReadonlyArray<{ value: FarmerSalePaymentMethod; label: string }> = [
  { value: 'FarmerWallet', label: 'Farmer Wallet' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Upi', label: 'UPI' },
];

export interface PaymentMethodCardProps {
  paymentMethod: FarmerSalePaymentMethod;
  upiReference: string;
  onMethodChange: (method: FarmerSalePaymentMethod) => void;
  onUpiReferenceChange: (reference: string) => void;
  quote?: FarmerPurchaseQuoteDto;
  upiError?: string | null;
  disabled?: boolean;
}

export function PaymentMethodCard({
  paymentMethod,
  upiReference,
  onMethodChange,
  onUpiReferenceChange,
  quote,
  upiError,
  disabled = false,
}: PaymentMethodCardProps) {
  const walletInsufficient =
    paymentMethod === 'FarmerWallet' && quote ? quote.grandTotalAmount > quote.availableWalletBalance : false;

  return (
    <NumberedSectionCard step={4} title="Payment method">
      <div className="space-y-3">
        <SegmentedChoice
          options={PAYMENT_OPTIONS.map((option) => ({
            ...option,
            disabled: disabled && option.value !== paymentMethod,
          }))}
          value={paymentMethod}
          onChange={onMethodChange}
          ariaLabel="Farmer sale payment method"
        />

        {paymentMethod === 'Upi' && (
          <Input
            label="UPI reference"
            required
            size="sm"
            value={upiReference}
            disabled={disabled}
            maxLength={100}
            onChange={(event) => onUpiReferenceChange(event.target.value)}
            error={upiError ?? undefined}
            placeholder="Enter UPI transaction reference"
          />
        )}

        {paymentMethod === 'FarmerWallet' && quote && (
          <>
            <BalanceSourceNote
              postedBalance={quote.postedWalletBalance}
              activeHolds={quote.activeWalletHolds}
              availableBalance={quote.availableWalletBalance}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-default bg-white px-3 py-2 text-sm">
              <span className="text-secondary">Debit on issue</span>
              <strong className="text-primary">
                {formatIndianCurrency(quote.grandTotalAmount, { stripZeroDecimals: true })}
              </strong>
            </div>
            {walletInsufficient && (
              <Alert tone="danger" variant="bordered">
                Insufficient farmer wallet balance. Available{' '}
                {formatIndianCurrency(quote.availableWalletBalance, { stripZeroDecimals: true })}, required{' '}
                {formatIndianCurrency(quote.grandTotalAmount, { stripZeroDecimals: true })}.
              </Alert>
            )}
          </>
        )}

        {paymentMethod === 'Cash' && (
          <p className="text-xs text-secondary">
            Cash is collected at issue. No farmer wallet debit is posted, and any cancellation creates a
            Pending Refund until confirmed by FPC Admin.
          </p>
        )}
        {paymentMethod === 'Upi' && (
          <p className="text-xs text-secondary">
            Record the UPI reference. No farmer wallet debit is posted, and any cancellation creates a
            Pending Refund until confirmed by FPC Admin.
          </p>
        )}
      </div>
    </NumberedSectionCard>
  );
}
