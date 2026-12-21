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
import type {
  EligibleFarmerOptionDto,
  PurchaseVoucherDetailDto,
  PurchaseVoucherLineDto,
} from '../../types/procurement.types';
import { PAYMENT_OPTIONS } from '../../constants/paymentOptions';

interface ProducePurchaseReviewStepProps {
  selectedFarmer: EligibleFarmerOptionDto | null;
  voucher: PurchaseVoucherDetailDto;
}

export function ProducePurchaseReviewStep({
  selectedFarmer,
  voucher,
}: ProducePurchaseReviewStepProps) {
  const activePaymentOption =
    PAYMENT_OPTIONS.find((p) => p.value === voucher.paymentMethod) ?? PAYMENT_OPTIONS[0];

  const cgstTotal = useMemo(
    () => voucher.lines.reduce((sum, l) => sum + (l.cgstAmount ?? 0), 0),
    [voucher.lines]
  );
  const sgstTotal = useMemo(
    () => voucher.lines.reduce((sum, l) => sum + (l.sgstAmount ?? 0), 0),
    [voucher.lines]
  );
  const igstTotal = useMemo(
    () => voucher.lines.reduce((sum, l) => sum + (l.igstAmount ?? 0), 0),
    [voucher.lines]
  );

  const reviewColumns = useMemo<TableColumn<PurchaseVoucherLineDto>[]>(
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
      {
        id: 'godown',
        header: 'Receiving godown',
        tone: 'secondary',
        cell: (line) => `${line.storeName} · ${line.storeCode}`,
      },
      {
        id: 'gst',
        header: 'GST',
        align: 'right',
        tone: 'secondary',
        cell: (line) => {
          if (!line.gstRateConfigured) {
            return <span className="text-xs text-amber-700">0% (unconfigured)</span>;
          }
          const detail =
            (line.igstAmount ?? 0) > 0 || (line.igstRatePercent ?? 0) > 0
              ? `IGST ${line.igstRatePercent ?? 0}%`
              : `CGST ${line.cgstRatePercent ?? 0}% + SGST ${line.sgstRatePercent ?? 0}%`;
          return `${detail} (${formatIndianCurrency(line.gstAmount)})`;
        },
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (line) => <MoneyValue amount={line.lineTotalAmount} />,
      },
    ],
    []
  );

  return (
    <div className="space-y-5">
      <StatCardGrid columns={3}>
        <StatCard
          label="Registered farmer"
          value={selectedFarmer?.fullName ?? voucher.farmerName}
          hint={`${selectedFarmer?.memberCode ?? voucher.farmerMemberCode} · Active`}
        />
        <StatCard
          label="Purchase total"
          value={<MoneyValue amount={voucher.grandTotalAmount} />}
          hint="INR · server-verified"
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
            {voucher.farmerName} · {voucher.farmerMemberCode}
            {selectedFarmer?.village ? ` · ${selectedFarmer.village}` : ''}
          </p>
        </div>
        <Table
          ariaLabel="Produce breakdown"
          data={voucher.lines}
          columns={reviewColumns}
          getRowKey={(line) => line.id}
        />
        <div className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-200 pt-3 text-xs text-secondary">
          <span>
            Subtotal: <strong className="text-primary"><MoneyValue amount={voucher.subtotalAmount} /></strong>
          </span>
          {voucher.supplyType === 'InterState' ? (
            <span>
              IGST: <strong className="text-primary"><MoneyValue amount={igstTotal} /></strong>
            </span>
          ) : (
            <>
              <span>
                CGST: <strong className="text-primary"><MoneyValue amount={cgstTotal} /></strong>
              </span>
              <span>
                SGST: <strong className="text-primary"><MoneyValue amount={sgstTotal} /></strong>
              </span>
            </>
          )}
          <span>
            Total GST: <strong className="text-primary"><MoneyValue amount={voucher.totalGstAmount} /></strong>
          </span>
          <span>
            Grand Total: <strong className="text-sm text-primary"><MoneyValue amount={voucher.grandTotalAmount} /></strong>
          </span>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-primary">Payment information</h2>
        <p className="mt-1 text-sm font-medium text-primary">
          {voucher.paymentMethod === 'FarmerWallet'
            ? `Wallet credit on approval: ${formatIndianCurrency(voucher.grandTotalAmount)}`
            : voucher.paymentMethod === 'Cash'
              ? `Cash payable after approval: ${formatIndianCurrency(voucher.grandTotalAmount)}`
              : `Bank transfer payable after approval: ${formatIndianCurrency(voucher.grandTotalAmount)}`}
        </p>
        <p className="mt-0.5 text-xs text-secondary">{activePaymentOption.hint}</p>
      </Card>

      <Alert tone="info">
        <strong>Approval is required.</strong> Submitting reserves one voucher number. Stock and wallet balances do not change until approval.
      </Alert>
    </div>
  );
}
