import React, { useState } from 'react';
import { Button, Input, Modal } from '../../../../shared/components';
import { useUpdateInventoryFarmerProductSettingsMutation } from '../../api/inventoryApi';
import type { InventoryFarmerProductDetailDto } from '../../types/inventory.types';
import { extractApiErrorMessage } from '../../utils/inventoryFormat';

interface FarmerProductSettingsModalProps {
  product: Pick<
    InventoryFarmerProductDetailDto,
    'inputProductId' | 'name' | 'sku' | 'unit' | 'reorderLevel' | 'manualValuationRate'
  >;
  onClose: () => void;
  onSaved?: () => void;
}

export const FarmerProductSettingsModal: React.FC<FarmerProductSettingsModalProps> = ({
  product,
  onClose,
  onSaved,
}) => {
  const [reorderLevel, setReorderLevel] = useState<string>(
    product.reorderLevel !== null ? String(product.reorderLevel) : ''
  );
  const [valuationRate, setValuationRate] = useState<string>(
    product.manualValuationRate !== null ? String(product.manualValuationRate) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const [updateSettings, { isLoading }] = useUpdateInventoryFarmerProductSettingsMutation();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsedReorder = reorderLevel.trim() === '' ? null : Number(reorderLevel);
    const parsedRate = valuationRate.trim() === '' ? null : Number(valuationRate);

    if (parsedReorder !== null && (!Number.isFinite(parsedReorder) || parsedReorder < 0)) {
      setError('Reorder level must be zero or greater.');
      return;
    }
    if (parsedRate !== null && (!Number.isFinite(parsedRate) || parsedRate < 0)) {
      setError('Valuation rate must be zero or greater.');
      return;
    }

    try {
      await updateSettings({
        inputProductId: product.inputProductId,
        data: {
          reorderLevel: parsedReorder,
          valuationRate: parsedRate,
        },
      }).unwrap();
      onSaved?.();
      onClose();
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Could not save settings.'));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Farmer Product Inventory Settings"
      description={`${product.name} · ${product.sku}`}
      size="md"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="farmer-product-settings-form"
            variant="primary"
            size="sm"
            loading={isLoading}
            loadingText="Saving..."
          >
            Save settings
          </Button>
        </>
      }
    >
      <form id="farmer-product-settings-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="inventory-form-error" role="alert">
            {error}
          </p>
        )}

        <p className="inventory-modal-note">
          Leave a field blank to keep it <strong>Not configured</strong>. Batch costs from goods
          receipts are always preferred for purchase valuation; the manual rate below is used only
          when batch cost is missing.
        </p>

        <Input
          label={`Reorder level (${product.unit})`}
          type="number"
          min={0}
          step="0.001"
          value={reorderLevel}
          onChange={(e) => setReorderLevel(e.target.value)}
          placeholder="Not configured"
        />

        <Input
          label={`Fallback valuation rate (₹/${product.unit}, excl. GST)`}
          type="number"
          min={0}
          step="0.01"
          value={valuationRate}
          onChange={(e) => setValuationRate(e.target.value)}
          placeholder="Not configured"
        />
      </form>
    </Modal>
  );
};
