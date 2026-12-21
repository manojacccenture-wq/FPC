import { useState } from 'react';
import { Modal } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Input } from '../../../shared/components/Input';
import { Select } from '../../../shared/components/Select';
import { Alert } from '../../../shared/components/Alert';
import { hasAtMostDecimals } from '../../../shared/utils/money';
import {
  formatRateUnit,
  toNormalizedKg,
  type QuantityUnit,
} from '../../../shared/utils/units';
import type { CatalogCommodityDto } from '../../onboarding/api/businessCatalogApi';
import { purchaseLineSchema } from '../schemas/producePurchase.schema';
import type { EligibleWarehouseOptionDto } from '../types/procurement.types';

export interface DraftPurchaseLine {
  clientId: string;
  commodityId: string;
  commodityName: string;
  storeId: string;
  storeLabel: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  unitRate: number;
}

interface PurchaseLineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (line: DraftPurchaseLine) => void;
  initialLine?: DraftPurchaseLine | null;
  existingLines: ReadonlyArray<DraftPurchaseLine>;
  commodities: CatalogCommodityDto[];
  warehouses: EligibleWarehouseOptionDto[];
}

export function PurchaseLineModal({
  isOpen,
  onClose,
  onSave,
  initialLine,
  existingLines,
  commodities,
  warehouses,
}: PurchaseLineModalProps) {
  const [commodityId, setCommodityId] = useState(initialLine?.commodityId ?? '');
  const [storeId, setStoreId] = useState(initialLine?.storeId ?? (warehouses[0]?.id ?? ''));
  const [enteredQuantity, setEnteredQuantity] = useState(
    initialLine ? String(initialLine.enteredQuantity) : ''
  );
  const [enteredUnit, setEnteredUnit] = useState<QuantityUnit>(initialLine?.enteredUnit ?? 'Kg');
  const [unitRate, setUnitRate] = useState(initialLine ? String(initialLine.unitRate) : '');
  const [error, setError] = useState<string | null>(null);

  const selectedCommodity = commodities.find((c) => c.id === commodityId);
  const qtyNum = Number(enteredQuantity);
  const normalizedKg = Number.isFinite(qtyNum) && qtyNum > 0 ? toNormalizedKg(qtyNum, enteredUnit) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!commodityId || !selectedCommodity) {
      setError('Please select a produce commodity.');
      return;
    }
    const warehouse = warehouses.find((w) => w.id === storeId);
    if (!warehouse) {
      setError('Please select a receiving warehouse godown.');
      return;
    }

    const trimmedQty = enteredQuantity.trim();
    if (!trimmedQty || !hasAtMostDecimals(trimmedQty, 3)) {
      setError('Quantity must be a valid positive number with at most 3 decimal places.');
      return;
    }
    const trimmedRate = unitRate.trim();
    if (!trimmedRate || !hasAtMostDecimals(trimmedRate, 4)) {
      setError('Unit rate must be a valid positive number with at most 4 decimal places.');
      return;
    }

    const parsed = purchaseLineSchema.safeParse({
      commodityId,
      storeId: warehouse.id,
      enteredQuantity: Number(trimmedQty),
      enteredUnit,
      unitRate: Number(trimmedRate),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the entered produce line values.');
      return;
    }

    const isDuplicate = existingLines.some(
      (line) =>
        line.clientId !== initialLine?.clientId &&
        line.commodityId === parsed.data.commodityId &&
        line.storeId === parsed.data.storeId
    );
    if (isDuplicate) {
      setError(
        'This commodity and receiving godown combination is already added. Edit the existing line instead.'
      );
      return;
    }

    onSave({
      clientId: initialLine?.clientId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      commodityId: parsed.data.commodityId,
      commodityName: selectedCommodity.displayName || selectedCommodity.exactName,
      storeId: warehouse.id,
      storeLabel: `${warehouse.storeName} · ${warehouse.storeCode}`,
      enteredQuantity: parsed.data.enteredQuantity,
      enteredUnit: parsed.data.enteredUnit,
      unitRate: parsed.data.unitRate,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialLine ? 'Edit produce item' : 'Add produce item'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Produce / commodity" required>
            <Select
              value={commodityId}
              onChange={(e) => setCommodityId(e.target.value)}
              options={[
                { value: '', label: 'Select commodity...' },
                ...commodities.map((c) => ({
                  value: c.id,
                  label: c.displayName || c.exactName,
                })),
              ]}
            />
          </FormField>

          <FormField label="Receiving godown (Warehouse)" required>
            <Select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              options={[
                { value: '', label: 'Select warehouse...' },
                ...warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.storeName} · ${w.storeCode}`,
                })),
              ]}
            />
          </FormField>

          <FormField label="Quantity" required helperText="Up to 3 decimal places">
            <Input
              type="number"
              min="0.001"
              step="0.001"
              value={enteredQuantity}
              onChange={(e) => setEnteredQuantity(e.target.value)}
              placeholder="e.g. 240"
            />
          </FormField>

          <FormField label="Unit" required helperText="1 quintal = 100 kg">
            <Select
              value={enteredUnit}
              onChange={(e) => setEnteredUnit(e.target.value as QuantityUnit)}
              options={[
                { value: 'Kg', label: 'Kilogram (kg)' },
                { value: 'Quintal', label: 'Quintal (qtl)' },
              ]}
            />
          </FormField>

          <FormField
            label={`Unit rate (₹ / ${formatRateUnit(enteredUnit)})`}
            required
            helperText="Up to 4 decimal places"
          >
            <Input
              type="number"
              min="0.0001"
              step="0.0001"
              value={unitRate}
              onChange={(e) => setUnitRate(e.target.value)}
              placeholder="e.g. 25"
            />
          </FormField>

          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Normalized weight</span>
              <span className="font-medium text-slate-900">
                {normalizedKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Taxable amount, CGST/SGST/IGST, and totals are calculated by the server after adding this item to the entry table.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {initialLine ? 'Update item' : 'Add item'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
