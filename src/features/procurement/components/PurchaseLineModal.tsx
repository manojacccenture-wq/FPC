import { useState } from 'react';
import { Modal } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Input } from '../../../shared/components/Input';
import { Select } from '../../../shared/components/Select';
import { Alert } from '../../../shared/components/Alert';
import { formatIndianCurrency, roundMoney } from '../../../shared/utils/money';
import {
  formatRateUnit,
  toNormalizedKg,
  type QuantityUnit,
} from '../../../shared/utils/units';
import type { CatalogCommodityDto } from '../../onboarding/api/businessCatalogApi';
import type {
  CommodityTaxOptionDto,
  EligibleWarehouseOptionDto,
} from '../types/procurement.types';

export interface DraftPurchaseLine {
  clientId: string;
  commodityId: string;
  commodityName: string;
  storeId: string;
  storeLabel: string;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  unitRate: number;
  gstRatePercent: number;
  gstRateConfigured: boolean;
}

interface PurchaseLineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (line: DraftPurchaseLine) => void;
  initialLine?: DraftPurchaseLine | null;
  commodities: CatalogCommodityDto[];
  warehouses: EligibleWarehouseOptionDto[];
  taxConfigs: CommodityTaxOptionDto[];
}

export function PurchaseLineModal({
  isOpen,
  onClose,
  onSave,
  initialLine,
  commodities,
  warehouses,
  taxConfigs,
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
  const taxConfig = taxConfigs.find((t) => t.commodityId === commodityId);
  const gstRatePercent = taxConfig?.isConfigured ? taxConfig.gstRatePercent : 0;
  const gstRateConfigured = Boolean(taxConfig?.isConfigured);

  const qtyNum = Number(enteredQuantity) || 0;
  const rateNum = Number(unitRate) || 0;
  const normalizedKg = toNormalizedKg(qtyNum, enteredUnit);
  const taxableAmount = roundMoney(qtyNum * rateNum);
  const gstAmount = roundMoney((taxableAmount * gstRatePercent) / 100);
  const lineTotal = roundMoney(taxableAmount + gstAmount);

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
    if (qtyNum <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (rateNum <= 0) {
      setError('Unit rate must be greater than zero.');
      return;
    }

    onSave({
      clientId: initialLine?.clientId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      commodityId,
      commodityName: selectedCommodity.displayName || selectedCommodity.exactName,
      storeId: warehouse.id,
      storeLabel: `${warehouse.storeName} · ${warehouse.storeCode}`,
      enteredQuantity: qtyNum,
      enteredUnit,
      unitRate: rateNum,
      gstRatePercent,
      gstRateConfigured,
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

          <FormField label="Quantity" required>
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
            <div className="mt-1 flex items-center justify-between text-slate-600">
              <span>GST ({gstRatePercent}%)</span>
              <span className="font-medium text-slate-900">
                {formatIndianCurrency(gstAmount)}
              </span>
            </div>
            {commodityId && !gstRateConfigured && (
              <p className="mt-1 text-xs text-amber-700">
                No GST rate configured — 0% fallback applied.
              </p>
            )}
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-medium text-slate-700">Line total</span>
              <span className="text-base font-semibold text-[#115E3B]">
                {formatIndianCurrency(lineTotal)}
              </span>
            </div>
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
