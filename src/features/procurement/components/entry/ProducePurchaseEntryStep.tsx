import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
  MoneyValue,
  SegmentedChoice,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import {
  FarmerLookupSelect,
  type FarmerLookupResultItem,
} from '../../../farmers/components/lookup/FarmerLookupSelect';
import type { EntityLookupOption } from '../../../../shared/types/entityLookup.types';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit } from '../../../../shared/utils/units';
import type {
  PaymentMethod,
  PurchaseVoucherTaxPreviewDto,
  PurchaseVoucherTaxPreviewLineDto,
} from '../../types/procurement.types';
import { PAYMENT_OPTIONS } from '../../constants/paymentOptions';
import type { DraftPurchaseLine } from '../PurchaseLineModal';

export interface PurchaseDraftState {
  farmerId: string;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  lines: DraftPurchaseLine[];
}

interface ProducePurchaseEntryStepProps {
  draft: PurchaseDraftState;
  selectedFarmerFallback?: EntityLookupOption<FarmerLookupResultItem> | null;
  minDate: string;
  maxDate: string;
  taxPreview: PurchaseVoucherTaxPreviewDto | null;
  isPreviewLoading: boolean;
  previewError: string | null;
  onRetryPreview: () => void;
  onUpdateDraft: <K extends keyof PurchaseDraftState>(
    key: K,
    value: PurchaseDraftState[K]
  ) => void;
  onSelectFarmer: (farmerId: string, farmer: FarmerLookupResultItem | null) => void;
  onAddItem: () => void;
  onEditLine: (line: DraftPurchaseLine) => void;
  onRemoveLine: (clientId: string) => void;
}

export function ProducePurchaseEntryStep({
  draft,
  selectedFarmerFallback = null,
  minDate,
  maxDate,
  taxPreview,
  isPreviewLoading,
  previewError,
  onRetryPreview,
  onUpdateDraft,
  onSelectFarmer,
  onAddItem,
  onEditLine,
  onRemoveLine,
}: ProducePurchaseEntryStepProps) {
  const activePaymentOption =
    PAYMENT_OPTIONS.find((p) => p.value === draft.paymentMethod) ?? PAYMENT_OPTIONS[0];

  const previewLineByPair = useMemo(() => {
    const map = new Map<string, PurchaseVoucherTaxPreviewLineDto>();
    for (const line of taxPreview?.lines ?? []) {
      map.set(`${line.commodityId}|${line.storeId}`, line);
    }
    return map;
  }, [taxPreview?.lines]);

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
        cell: (line) => {
          if (isPreviewLoading) return <span className="text-xs text-secondary">Calculating…</span>;
          const previewLine = previewLineByPair.get(`${line.commodityId}|${line.storeId}`);
          if (!previewLine) return <span className="text-secondary">—</span>;
          if (!previewLine.gstRateConfigured) return <span className="text-xs text-amber-700">0% (unconfigured)</span>;
          return `${previewLine.gstRatePercent}%`;
        },
      },
      {
        id: 'total',
        header: 'Line total',
        align: 'right',
        tone: 'medium',
        cell: (line) => {
          if (isPreviewLoading) return <span className="text-xs text-secondary">Calculating…</span>;
          const previewLine = previewLineByPair.get(`${line.commodityId}|${line.storeId}`);
          if (!previewLine) return <span className="text-secondary">—</span>;
          return <MoneyValue amount={previewLine.lineTotalAmount} />;
        },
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
    [draft.lines.length, isPreviewLoading, onEditLine, onRemoveLine, previewLineByPair]
  );

  const cgstTotal = useMemo(
    () => (taxPreview?.lines ?? []).reduce((sum, l) => sum + l.cgstAmount, 0),
    [taxPreview?.lines]
  );
  const sgstTotal = useMemo(
    () => (taxPreview?.lines ?? []).reduce((sum, l) => sum + l.sgstAmount, 0),
    [taxPreview?.lines]
  );
  const igstTotal = useMemo(
    () => (taxPreview?.lines ?? []).reduce((sum, l) => sum + l.igstAmount, 0),
    [taxPreview?.lines]
  );

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-base font-semibold text-primary">Purchase details</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField label="Registered farmer" required>
            <FarmerLookupSelect
              variant="eligible"
              value={draft.farmerId}
              selectedOptionFallback={selectedFarmerFallback}
              onChange={onSelectFarmer}
              placeholder="Select eligible farmer..."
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
          {taxPreview?.hasUnconfiguredTax && (
            <Badge variant="warning">Unconfigured GST · 0% fallback</Badge>
          )}
        </div>

        {previewError && (
          <Alert tone="warning">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{previewError}</span>
              <Button type="button" variant="secondary" size="xs" onClick={onRetryPreview}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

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
            1 quintal = 100 kg. Same commodity can be added for a different godown.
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
          {!taxPreview
            ? draft.farmerId && draft.lines.length > 0
              ? 'Calculating server-verified amount…'
              : 'Select a farmer and add items to calculate the payable amount.'
            : draft.paymentMethod === 'FarmerWallet'
              ? `Amount to credit: ${formatIndianCurrency(taxPreview.grandTotalAmount)}`
              : draft.paymentMethod === 'Cash'
                ? `Cash payable after approval: ${formatIndianCurrency(taxPreview.grandTotalAmount)}`
                : `Bank transfer payable after approval: ${formatIndianCurrency(taxPreview.grandTotalAmount)}`}
        </p>
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-secondary">
            Calculated purchase total {taxPreview ? `(${taxPreview.supplyType === 'InterState' ? 'Inter-State' : 'Intra-State'})` : ''}
          </p>
          {isPreviewLoading && <Badge variant="info">Updating totals…</Badge>}
        </div>
        <p className="mt-1 text-3xl font-bold text-primary">
          {taxPreview && !isPreviewLoading ? (
            <MoneyValue amount={taxPreview.grandTotalAmount} />
          ) : (
            <span className="text-secondary">—</span>
          )}
        </p>
        {taxPreview && !isPreviewLoading ? (
          <p className="mt-1 text-xs text-secondary">
            Subtotal <MoneyValue amount={taxPreview.subtotalAmount} /> + GST{' '}
            <MoneyValue amount={taxPreview.totalGstAmount} />
            {taxPreview.supplyType === 'InterState' ? (
              <> (IGST <MoneyValue amount={igstTotal} />)</>
            ) : (
              <>
                {' '}(CGST <MoneyValue amount={cgstTotal} /> · SGST <MoneyValue amount={sgstTotal} />)
              </>
            )}
            {' '}· Total weight {taxPreview.totalQuantityKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg
          </p>
        ) : (
          <p className="mt-1 text-xs text-secondary">
            {draft.farmerId && draft.lines.length > 0
              ? isPreviewLoading
                ? 'Fetching authoritative GST calculation from server…'
                : 'Totals will be calculated by the server on save.'
              : 'Select a farmer and add at least one produce line to preview GST and totals.'}
          </p>
        )}
      </Card>
    </div>
  );
}
