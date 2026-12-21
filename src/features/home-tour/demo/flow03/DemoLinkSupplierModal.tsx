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
import type { DemoInputProduct, DemoSupplier } from '../demo.types';

export interface DemoLinkSupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: DemoInputProduct | null;
  suppliers: ReadonlyArray<DemoSupplier>;
  onSave: (payload: {
    productId: string;
    supplierId: string;
    supplierSku: string;
    unitPrice: number;
    isPreferred: boolean;
  }) => void;
}

export const DemoLinkSupplierModal: React.FC<DemoLinkSupplierModalProps> = ({
  isOpen,
  onClose,
  product,
  suppliers,
  onSave,
}) => {
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [supplierSku, setSupplierSku] = useState('SAMPLE-SKU-01');
  const [unitPrice, setUnitPrice] = useState('1250');
  const [isPreferred, setIsPreferred] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(unitPrice);
    if (!supplierId) {
      setError('Select a sample supplier.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Enter a valid positive sample unit price.');
      return;
    }
    setError(null);
    onSave({
      productId: product.id,
      supplierId,
      supplierSku: supplierSku.trim() || 'SAMPLE-SKU',
      unitPrice: numericPrice,
      isPreferred,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Link Sample Supplier · ${product.name}`}
      description="Simulates saving a supplier-specific price offer for this product in memory only."
      size="md"
      showCloseButton
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="demo-link-supplier-form" variant="primary" size="sm">
            Simulate Link Supplier
          </Button>
        </div>
      }
    >
      <form id="demo-link-supplier-form" onSubmit={handleSubmit} className="space-y-4">
        <Alert tone="info" variant="bordered">
          DEMO MODE: Linking a supplier makes the product visible in the sample Product Catalogue
          with supplier-specific pricing.
        </Alert>

        {error && (
          <Alert tone="danger" variant="bordered">
            {error}
          </Alert>
        )}

        <FormField label="Sample Supplier" required>
          <Select
            size="sm"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            options={suppliers.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.state})`,
            }))}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Supplier SKU (Sample)">
            <Input
              size="sm"
              value={supplierSku}
              onChange={(e) => setSupplierSku(e.target.value)}
              placeholder="e.g. SUP-DAP-50"
            />
          </FormField>

          <FormField label={`Unit Price (₹ / ${product.unit})`} required>
            <Input
              size="sm"
              type="number"
              min={1}
              step="0.01"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
            />
          </FormField>
        </div>

        <Switch
          checked={isPreferred}
          onChange={(e) => setIsPreferred(e.target.checked)}
          label="Set as preferred sample supplier"
        />
      </form>
    </Modal>
  );
};
