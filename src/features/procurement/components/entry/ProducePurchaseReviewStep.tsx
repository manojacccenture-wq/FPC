import { useMemo } from 'react';
import {
  Alert,
  Card,
  MoneyValue,
  StatCard,
  StatCardGrid,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit } from '../../../../shared/utils/units';
import { computeLineAmounts } from '../../utils/purchaseTotals';
import type { EligibleFarmerOptionDto, PaymentMethod } from '../../types/procurement.types';
import type { DraftPurchaseLine } from '../PurchaseLineModal';
import {
  PAYMENT_OPTIONS,
  type DraftTotalsSummary,
} from './ProducePurchaseEntryStep';

interface ProducePurchaseReviewStepProps {
  selectedFarmer: EligibleFarmerOptionDto | null;
  lines: DraftPurchaseLine[];
  paymentMethod: PaymentMethod;
  totals: DraftTotalsSummary;
}

export function ProducePurchaseReviewStep({
  selectedFarmer,
  lines,
  paymentMethod,
  totals,
}: ProducePurchaseReviewStepProps) {
  const activePaymentOption =
    PAYMENT_OPTIONS.find((p) => p.value === paymentMethod) ?? PAYMENT_OPTIONS[0];

  const reviewColumns = useMemo<TableColumn<DraftPurchaseLine>[]>(
    () => [
      { id: 'product', header: 'Product', tone: 'strong', cell: (line) => line.commodityName },
      {
        id: 'qty',
        header: 'Quantity / unit',
        tone: 'secondary',
        cell: (line) => formatQuantity(line.enteredQuantity, line.enteredUnit),
      },
      {
        id: 'rate',
        header: 'Rate',
        tone: 'secondary',
        cell: (line) =>
          `${formatIndianCurrency(line.unitRate, { stripZeroDecimals: true })} / ${formatRateUnit(line.enteredUnit)}`,
      },
      { id: 'godown', header: 'Receiving godown', tone: 'secondary', cell: (line) => line.storeLabel },
      {
        id: 'gst',
        header: 'GST',
        align: 'right',
        tone: 'secondary',
        cell: (line) => {
          const { gstAmount } = computeLineAmounts(line);
          return `${line.gstRatePercent}% (${formatIndianCurrency(gstAmount)})`;
        },
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (line) => <MoneyValue amount={computeLineAmounts(line).lineTotalAmount} />,
      },
    ],
    []
  );

  return (
    <div className="space-y-5">
      <StatCardGrid columns={3}>
        <StatCard
          label="Registered farmer"
          value={selectedFarmer?.fullName ?? '—'}
          hint={`${selectedFarmer?.memberCode ?? ''} · Active`}
        />
        <StatCard
          label="Purchase total"
          value={<MoneyValue amount={totals.grandTotalAmount} />}
          hint="INR · payable after approval"
        />
        <StatCard
          label="Payment method"
          value={activePaymentOption.label}
          hint="Approval required"
        />
      </StatCardGrid>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="text-base font-semibold text-primary">Produce breakdown</h2>
          <p className="mt-0.5 text-xs text-secondary">
            {selectedFarmer?.fullName} · {selectedFarmer?.memberCode}
            {selectedFarmer?.village ? ` · ${selectedFarmer.village}` : ''}
          </p>
        </div>
        <Table
          ariaLabel="Produce breakdown"
          data={lines}
          columns={reviewColumns}
          getRowKey={(line) => line.clientId}
        />
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-primary">Payment information</h2>
        <p className="mt-1 text-sm font-medium text-primary">
          {paymentMethod === 'FarmerWallet'
            ? `Wallet credit on approval: ${formatIndianCurrency(totals.grandTotalAmount)}`
            : paymentMethod === 'Cash'
              ? `Cash payable after approval: ${formatIndianCurrency(totals.grandTotalAmount)}`
              : `Bank transfer payable after approval: ${formatIndianCurrency(totals.grandTotalAmount)}`}
        </p>
        <p className="mt-0.5 text-xs text-secondary">{activePaymentOption.hint}</p>
      </Card>

      <Alert tone="info">
        <strong>Approval is required.</strong> Submitting reserves one voucher number. Stock and wallet balances do not change until approval.
      </Alert>
    </div>
  );
}
