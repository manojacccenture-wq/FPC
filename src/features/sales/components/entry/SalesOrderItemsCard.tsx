import { useMemo } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
  MoneyValue,
  Select,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit, type QuantityUnit } from '../../../../shared/utils/units';
import { computeSalesLineAmounts, normalizeSellingRate } from '../../utils/salesTotals';
import type {
  LineComposerState,
  SalesOrderLineDraft,
  SalesProductOptionDto,
} from '../../types/sales.types';

interface SalesOrderItemsCardProps {
  storeSelected: boolean;
  products: SalesProductOptionDto[];
  isLoadingProducts: boolean;
  productsError: string | null;
  onRetryProducts: () => void;
  lines: SalesOrderLineDraft[];
  composer: LineComposerState;
  composerError: string | null;
  onUpdateComposer: <K extends keyof LineComposerState>(
    key: K,
    value: LineComposerState[K]
  ) => void;
  onAddOrUpdateLine: () => void;
  onCancelEdit: () => void;
  onEditLine: (line: SalesOrderLineDraft) => void;
  onRemoveLine: (clientId: string) => void;
}

export function SalesOrderItemsCard({
  storeSelected,
  products,
  isLoadingProducts,
  productsError,
  onRetryProducts,
  lines,
  composer,
  composerError,
  onUpdateComposer,
  onAddOrUpdateLine,
  onCancelEdit,
  onEditLine,
  onRemoveLine,
}: SalesOrderItemsCardProps) {
  const selectedProduct = useMemo(
    () => products.find((p) => p.skuId === composer.skuId) ?? null,
    [products, composer.skuId]
  );

  const previewRate = selectedProduct
    ? normalizeSellingRate(selectedProduct.baseSellingRate, selectedProduct.baseUnit, composer.unit)
    : 0;

  const availableDisplayKg = selectedProduct?.availableQuantityKg ?? 0;
  const noSkusConfigured =
    storeSelected && !isLoadingProducts && !productsError && products.length === 0;
  const allOutOfStock =
    storeSelected &&
    !isLoadingProducts &&
    !productsError &&
    products.length > 0 &&
    products.every((p) => p.availableQuantityKg <= 0);

  // Preserves exact reference screenshot column count (OD-04) + Actions column (BQ-07)
  const columns = useMemo<TableColumn<SalesOrderLineDraft>[]>(
    () => [
      { id: 'product', header: 'Product', tone: 'strong', cell: (l) => l.commodityName },
      { id: 'sku', header: 'SKU', tone: 'secondary', cell: (l) => l.sku },
      { id: 'grade', header: 'Grade / category', tone: 'secondary', cell: (l) => l.gradeLabel },
      {
        id: 'qty',
        header: 'Quantity',
        tone: 'secondary',
        cell: (l) => formatQuantity(l.enteredQuantity, l.enteredUnit),
      },
      {
        id: 'rate',
        header: 'Unit rate',
        tone: 'secondary',
        cell: (l) => {
          const calc = computeSalesLineAmounts(l);
          return `${formatIndianCurrency(calc.normalizedUnitRate, { stripZeroDecimals: true })} / ${formatRateUnit(l.enteredUnit)}`;
        },
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (l) => <MoneyValue amount={computeSalesLineAmounts(l).lineTotalAmount} />,
      },
      {
        id: 'status',
        header: 'Line status',
        cell: () => <StatusBadge status="Confirmed" />,
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (l) => (
          <div className="inline-flex items-center gap-1">
            <Button type="button" variant="ghost" size="xs" onClick={() => onEditLine(l)}>
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-danger hover:text-danger"
              onClick={() => onRemoveLine(l.clientId)}
            >
              Remove
            </Button>
          </div>
        ),
      },
    ],
    [onEditLine, onRemoveLine]
  );

  const selectPlaceholder = !storeSelected
    ? 'Select godown first...'
    : isLoadingProducts
      ? 'Loading products...'
      : productsError
        ? 'Failed to load products'
        : noSkusConfigured
          ? 'No active produce SKUs configured'
          : 'Select product SKU...';

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-primary">Produce selected for sale</h2>
        {lines.some((l) => !l.gstRateConfigured) && (
          <Badge variant="warning">Unconfigured GST · 0% fallback</Badge>
        )}
      </div>

      {productsError && (
        <Alert tone="danger">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{productsError}</span>
            <Button type="button" variant="secondary" size="xs" onClick={onRetryProducts}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {noSkusConfigured && (
        <Alert tone="warning">
          No active produce SKUs are configured for this FPC yet. Create SKU records via{' '}
          <code>POST /api/v1/sales/skus</code> before selecting products for sale.
        </Alert>
      )}

      {allOutOfStock && (
        <Alert tone="warning">
          Produce SKUs exist, but none have available stock in the selected dispatch godown.
        </Alert>
      )}

      <Table
        ariaLabel="Produce selected for sale"
        data={lines}
        columns={columns}
        getRowKey={(l) => l.clientId}
        emptyState={
          <p className="text-sm text-secondary">
            {storeSelected
              ? 'No produce items added yet. Select a product and quantity below.'
              : 'Select a dispatch godown above to view available produce stock.'}
          </p>
        }
      />

      <div className="grid grid-cols-1 items-end gap-3 border-t border-default pt-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <FormField
            label="Product"
            required
            helperText={
              selectedProduct
                ? `Rate: ${formatIndianCurrency(previewRate)} / ${formatRateUnit(composer.unit)} (read-only) · Available: ${availableDisplayKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg`
                : 'Selling rate is read-only from SKU master.'
            }
          >
            <Select
              disabled={
                !storeSelected ||
                isLoadingProducts ||
                Boolean(productsError) ||
                noSkusConfigured ||
                Boolean(composer.editingClientId)
              }
              value={composer.skuId}
              onChange={(e) => {
                const nextSkuId = e.target.value;
                const match = products.find((p) => p.skuId === nextSkuId);
                onUpdateComposer('skuId', nextSkuId);
                if (match) onUpdateComposer('unit', match.baseUnit);
              }}
              options={[
                { value: '', label: selectPlaceholder },
                ...products.map((p) => ({
                  value: p.skuId,
                  label:
                    p.availableQuantityKg > 0
                      ? `${p.commodityName} · ${p.sku} (${p.gradeLabel}) — ${p.availableQuantityKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg avail`
                      : `${p.commodityName} · ${p.sku} (${p.gradeLabel}) — Out of stock (0 kg)`,
                  disabled: p.availableQuantityKg <= 0,
                })),
              ]}
            />
          </FormField>
        </div>

        <div className="md:col-span-3">
          <FormField label="Quantity" required>
            <Input
              type="number"
              min="0.001"
              step="0.001"
              disabled={!storeSelected || !selectedProduct}
              value={composer.quantity}
              placeholder="e.g. 45"
              onChange={(e) => onUpdateComposer('quantity', e.target.value)}
            />
          </FormField>
        </div>

        <div className="md:col-span-2">
          <FormField label="Unit" required>
            <Select
              disabled={!storeSelected || !selectedProduct}
              value={composer.unit}
              onChange={(e) => onUpdateComposer('unit', e.target.value as QuantityUnit)}
              options={[
                { value: 'Kg', label: 'KG' },
                { value: 'Quintal', label: 'Quintal' },
              ]}
            />
          </FormField>
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-3 md:justify-end">
          {composer.editingClientId && (
            <Button type="button" variant="secondary" onClick={onCancelEdit}>
              Cancel
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            disabled={!storeSelected || !selectedProduct}
            onClick={onAddOrUpdateLine}
          >
            {composer.editingClientId ? 'Update' : 'Add Item'}
          </Button>
        </div>
      </div>

      {composerError && <p className="text-xs font-medium text-danger">{composerError}</p>}
    </Card>
  );
}
