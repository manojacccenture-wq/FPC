import React, { useState } from 'react';
import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
  Select,
  Switch,
} from '../../../../shared/components';
import {
  INPUT_CATEGORY_LABELS,
  INPUT_PRODUCT_CATEGORIES,
  INPUT_UNITS,
} from '../../../supplier-procurement/constants/catalogueCategories';
import type { InputProductCategory } from '../../../supplier-procurement/types/supplierProcurement.types';
import type { DemoGlobalCommodity } from '../demo.types';
import type { AddDemoProductPayload } from '../demoService';

export interface DemoInputProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  commodities: ReadonlyArray<DemoGlobalCommodity>;
  nextSkuPreview: string;
  onSave: (payload: AddDemoProductPayload) => void;
}

export const DemoInputProductModal: React.FC<DemoInputProductModalProps> = ({
  isOpen,
  onClose,
  commodities,
  nextSkuPreview,
  onSave,
}) => {
  const [commodityId, setCommodityId] = useState(commodities[0]?.id ?? '');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InputProductCategory>('Fertiliser');
  const [packDescription, setPackDescription] = useState('50 kg bag');
  const [unit, setUnit] = useState('bag');
  const [isBatchTracked, setIsBatchTracked] = useState(true);
  const [isExpiryTracked, setIsExpiryTracked] = useState(true);
  const [isManufacturingDateTracked, setIsManufacturingDateTracked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCommodity = commodities.find((c) => c.id === commodityId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commodityId) {
      setError('Select a sample global commodity.');
      return;
    }
    if (!name.trim()) {
      setError('Enter a sample product display name.');
      return;
    }
    setError(null);
    onSave({
      commodityId,
      name,
      category,
      packDescription,
      unit,
      isBatchTracked,
      isExpiryTracked,
      isManufacturingDateTracked,
    });
    setName('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Sample Input Product (DEMO ONLY)"
      description="Simulates creating an FPC input product linked to a Global Commodity. No database record is created."
      size="lg"
      showCloseButton
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="demo-input-product-form" variant="primary" size="sm">
            Simulate Save Product
          </Button>
        </div>
      }
    >
      <form id="demo-input-product-form" onSubmit={handleSubmit} className="space-y-4">
        <Alert tone="warning" variant="bordered">
          <strong>DEMO MODE:</strong> SKU is auto-generated in memory as{' '}
          <strong>{nextSkuPreview}</strong> (read-only). Batch numbers are captured during Goods
          Receipt, not on the catalogue product.
        </Alert>

        {error && (
          <Alert tone="danger" variant="bordered">
            {error}
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Global Commodity (Sample)" required>
            <Select
              size="sm"
              value={commodityId}
              onChange={(e) => setCommodityId(e.target.value)}
              options={commodities.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.code})`,
              }))}
            />
          </FormField>

          <FormField label="Generated Product SKU (Read-only)">
            <Input size="sm" value={nextSkuPreview} readOnly disabled />
          </FormField>

          <FormField label="FPC Display Name" required>
            <Input
              size="sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sample Urea Fertiliser"
            />
          </FormField>

          <FormField label="Category" required>
            <Select
              size="sm"
              value={category}
              onChange={(e) => setCategory(e.target.value as InputProductCategory)}
              options={INPUT_PRODUCT_CATEGORIES.map((c) => ({
                value: c,
                label: INPUT_CATEGORY_LABELS[c],
              }))}
            />
          </FormField>

          <FormField label="Pack Description">
            <Input
              size="sm"
              value={packDescription}
              onChange={(e) => setPackDescription(e.target.value)}
              placeholder="e.g. 50 kg bag"
            />
          </FormField>

          <FormField label="Unit" required>
            <Select
              size="sm"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              options={INPUT_UNITS.map((u) => ({ value: u, label: u }))}
            />
          </FormField>
        </div>

        {selectedCommodity && (
          <div className="rounded-lg border border-default bg-neutral-50 p-3 text-xs text-secondary">
            <strong>Centralized Sample GST:</strong>{' '}
            {selectedCommodity.gstConfigured
              ? `CGST ${selectedCommodity.cgstRatePercent}% + SGST ${selectedCommodity.sgstRatePercent}% (Intra-State) / IGST ${selectedCommodity.igstRatePercent}% (Inter-State)`
              : 'Not configured (0% applied with warning)'}
          </div>
        )}

        <div className="space-y-2 rounded-lg border border-default p-3">
          <p className="text-xs font-semibold text-primary">
            Goods Receipt Tracking Configuration (Flow 03)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <Switch
              checked={isBatchTracked}
              onChange={(e) => setIsBatchTracked(e.target.checked)}
              label="Batch Tracked"
            />
            <Switch
              checked={isExpiryTracked}
              onChange={(e) => setIsExpiryTracked(e.target.checked)}
              label="Expiry Date Tracked"
            />
            <Switch
              checked={isManufacturingDateTracked}
              onChange={(e) => setIsManufacturingDateTracked(e.target.checked)}
              label="Mfg Date Tracked"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
};
