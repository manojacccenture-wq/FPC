import React, { useState } from 'react';
import { Button, Input, Modal } from '../../../shared/components';
import { useUpdateInventoryCommoditySettingsMutation } from '../api/inventoryApi';
import type { InventoryCommodityRowDto } from '../types/inventory.types';
import { extractApiErrorMessage, formatInventoryQuantity } from '../utils/inventoryFormat';

interface CommoditySettingsModalProps {
  commodity: InventoryCommodityRowDto | null;
  onClose: () => void;
}

function parseOptionalNonNegative(raw: string): number | null | 'invalid' {
  const value = raw.trim();
  if (value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 'invalid';
  return parsed;
}

export const CommoditySettingsModal: React.FC<CommoditySettingsModalProps> = ({
  commodity,
  onClose,
}) => {
  const [valuationRate, setValuationRate] = useState(
    commodity?.valuationRatePerKg != null ? String(commodity.valuationRatePerKg) : ''
  );
  const [reorderLevel, setReorderLevel] = useState(
    commodity?.reorderLevelKg != null ? String(commodity.reorderLevelKg) : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [updateSettings, { isLoading }] = useUpdateInventoryCommoditySettingsMutation();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!commodity) return;
    setError(null);

    const rate = parseOptionalNonNegative(valuationRate);
    if (rate === 'invalid') {
      setError('Valuation rate must be zero or greater.');
      return;
    }
    const reorder = parseOptionalNonNegative(reorderLevel);
    if (reorder === 'invalid') {
      setError('Reorder level must be zero or greater.');
      return;
    }

    try {
      await updateSettings({
        commodityId: commodity.commodityId,
        data: {
          valuationRatePerKg: rate,
          reorderLevelKg: reorder,
        },
      }).unwrap();
      onClose();
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Could not update commodity settings.'));
    }
  };

  return (
    <Modal
      isOpen={Boolean(commodity)}
      onClose={onClose}
      title="Commodity Settings"
      description={
        commodity ? `${commodity.name} · ${commodity.code}` : undefined
      }
      size="md"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="inventory-settings-form"
            variant="primary"
            size="sm"
            loading={isLoading}
            loadingText="Saving..."
          >
            Save Settings
          </Button>
        </>
      }
    >
      <form id="inventory-settings-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="inventory-form-error" role="alert">
            {error}
          </p>
        )}
        {commodity && (
          <p className="inventory-modal-note">
            On hand {formatInventoryQuantity(commodity.onHandQuantity)} kg · Reserved{' '}
            {formatInventoryQuantity(commodity.reservedQuantity)} kg · Available{' '}
            {formatInventoryQuantity(commodity.availableQuantity)} kg
          </p>
        )}
        <div className="inventory-form-grid">
          <Input
            label="Valuation rate (₹/kg)"
            type="number"
            min={0}
            step="0.01"
            value={valuationRate}
            onChange={(e) => setValuationRate(e.target.value)}
            placeholder="Not configured"
            helperText="Leave blank to keep valuation not configured. Never treated as zero."
          />
          <Input
            label="Reorder level (kg)"
            type="number"
            min={0}
            step="0.001"
            value={reorderLevel}
            onChange={(e) => setReorderLevel(e.target.value)}
            placeholder="Not configured"
            helperText="Low stock when available quantity is at or below this level. Leave blank to clear."
          />
        </div>
      </form>
    </Modal>
  );
};
