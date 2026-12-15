import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  MoneyValue,
  SegmentedChoice,
  Select,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit } from '../../../../shared/utils/units';
import { computeLineAmounts } from '../../utils/purchaseTotals';
import type { EligibleFarmerOptionDto, PaymentMethod } from '../../types/procurement.types';
import type { DraftPurchaseLine } from '../PurchaseLineModal';

export interface PurchaseDraftState {
  farmerId: string;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  lines: DraftPurchaseLine[];
}

export const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string; hint: string }> = [
  {
    value: 'FarmerWallet',
    label: 'Farmer wallet',
    hint: 'Credited to the farmer wallet automatically on approval.',
  },
  {
    value: 'Cash',
    label: 'Cash',
    hint: 'Cash settlement is recorded separately after approval.',
  },
  {
    value: 'BankTransfer',
    label: 'Bank transfer',
    hint: 'Bank transfer with UTR and proof is recorded after approval.',
  },
];

export interface DraftTotalsSummary {
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
  totalQuantityKg: number;
  hasUnconfiguredTax: boolean;
}

interface ProducePurchaseEntryStepProps {
  draft: PurchaseDraftState;
  farmers: EligibleFarmerOptionDto[];
  minDate: string;
  maxDate: string;
  totals: DraftTotalsSummary;
  onUpdateDraft: <K extends keyof PurchaseDraftState>(
    key: K,
    value: PurchaseDraftState[K]
  ) => void;
  onAddItem: () => void;
  onEditLine: (line: DraftPurchaseLine) => void;
  onRemoveLine: (clientId: string) => void;
}

export function ProducePurchaseEntryStep({
  draft,
  farmers,
  minDate,
  maxDate,
  totals,
  onUpdateDraft,
  onAddItem,
  onEditLine,
  onRemoveLine,
}: ProducePurchaseEntryStepProps) {
  const activePaymentOption =
    PAYMENT_OPTIONS.find((p) => p.value === draft.paymentMethod) ?? PAYMENT_OPTIONS[0];

  const entryColumns = useMemo<TableColumn<DraftPurchaseLine>[]>(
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
        header: 'Unit rate',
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
        cell: (line) => `${line.gstRatePercent}%`,
      },
      {
        id: 'total',
        header: 'Line total',
        align: 'right',
        tone: 'medium',
        cell: (line) => <MoneyValue amount={computeLineAmounts(line).lineTotalAmount} />,
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (line) => (
          <div className="inline-flex items-center gap-1">
            <Button type="button" variant="ghost" size="xs" onClick={() => onEditLine(line)}>
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={draft.lines.length <= 1}
              className="text-danger hover:text-danger"
              onClick={() => onRemoveLine(line.clientId)}
            >
              Remove
            </Button>
          </div>
        ),
      },
    ],
    [draft.lines.length, onEditLine, onRemoveLine]
  );

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-base font-semibold text-primary">Purchase details</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField label="Registered farmer" required>
            <Select
              value={draft.farmerId}
              onChange={(e) => onUpdateDraft('farmerId', e.target.value)}
              options={[
                { value: '', label: 'Select eligible farmer...' },
                ...farmers.map((f) => ({
                  value: f.id,
                  label: `${f.fullName} · ${f.memberCode}${f.village ? ` (${f.village})` : ''}`,
                })),
              ]}
            />
          </FormField>

          <FormField
            label="Purchase date"
            required
            helperText={`Current Indian FY only (${minDate} to ${maxDate})`}
          >
            <Input
              type="date"
              min={minDate}
              max={maxDate}
              value={draft.purchaseDate}
              onChange={(e) => onUpdateDraft('purchaseDate', e.target.value)}
            />
          </FormField>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-primary">Produce line items</h2>
            <p className="mt-0.5 text-xs text-secondary">
              The unit rate applies to the selected unit. Stock is posted only when this purchase is approved.
            </p>
          </div>
          {totals.hasUnconfiguredTax && (
            <Badge variant="warning">Unconfigured GST · 0% fallback</Badge>
          )}
        </div>

        <Table
          ariaLabel="Produce line items"
          data={draft.lines}
          columns={entryColumns}
          getRowKey={(line) => line.clientId}
          emptyState={
            <p className="text-sm text-secondary">
              No produce items added yet. Click &ldquo;+ Add item&rdquo; to begin.
            </p>
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={onAddItem}
          >
            Add item
          </Button>
          <span className="text-xs text-secondary">
            1 quintal = 100 kg. Multiple lines of the same commodity are allowed.
          </span>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-primary">Payment method</h2>
        <p className="mt-0.5 text-xs text-secondary">
          The payment is recorded or credited when the purchase is approved.
        </p>
        <div className="mt-4">
          <SegmentedChoice<PaymentMethod>
            ariaLabel="Payment method"
            options={PAYMENT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            value={draft.paymentMethod}
            onChange={(value) => onUpdateDraft('paymentMethod', value)}
          />
        </div>
        <p className="mt-3 text-sm font-medium text-primary">{activePaymentOption.label}</p>
        <p className="text-xs text-secondary">
          {draft.paymentMethod === 'FarmerWallet'
            ? `Amount to credit: ${formatIndianCurrency(totals.grandTotalAmount)}`
            : draft.paymentMethod === 'Cash'
              ? `Cash payable after approval: ${formatIndianCurrency(totals.grandTotalAmount)}`
              : `Bank transfer payable after approval: ${formatIndianCurrency(totals.grandTotalAmount)}`}
        </p>
      </Card>

      <Card className="p-5">
        <p className="text-xs font-medium text-secondary">Calculated purchase total</p>
        <p className="mt-1 text-3xl font-bold text-primary">
          <MoneyValue amount={totals.grandTotalAmount} />
        </p>
        <p className="mt-1 text-xs text-secondary">
          Subtotal <MoneyValue amount={totals.subtotalAmount} /> + GST{' '}
          <MoneyValue amount={totals.totalGstAmount} /> · Total weight{' '}
          {totals.totalQuantityKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg
        </p>
      </Card>
    </div>
  );
}
