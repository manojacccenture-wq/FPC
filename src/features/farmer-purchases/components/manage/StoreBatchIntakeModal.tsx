import { useState } from 'react';
import { Alert, Button, Input, Modal, Select } from '../../../../shared/components';
import type { CreateStoreInputBatchRequest } from '../../types/farmerPurchase.types';
import type { ProductOption, PricingStoreOption } from './FarmerPricingModal';

export interface StoreBatchIntakeModalProps {
  isOpen: boolean;
  stores: ReadonlyArray<PricingStoreOption>;
  products: ReadonlyArray<ProductOption>;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateStoreInputBatchRequest) => Promise<void> | void;
}

export function StoreBatchIntakeModal({
  isOpen,
  stores,
  products,
  isLoading = false,
  onClose,
  onSubmit,
}: StoreBatchIntakeModalProps) {
  const [form, setForm] = useState<{
    storeId: string;
    inputProductId: string;
    batchNumber: string;
    expiryDate: string;
    quantity: string;
    error: string | null;
  }>({
    storeId: '',
    inputProductId: '',
    batchNumber: '',
    expiryDate: '',
    quantity: '',
    error: null,
  });

  const handleSubmit = async () => {
    const quantity = Number(form.quantity);
    if (!form.storeId || !form.inputProductId || !form.batchNumber.trim()) {
      setForm((prev) => ({ ...prev, error: 'Store, product and batch number are required.' }));
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setForm((prev) => ({ ...prev, error: 'Quantity must be greater than zero.' }));
      return;
    }
    setForm((prev) => ({ ...prev, error: null }));
    await onSubmit({
      storeId: form.storeId,
      inputProductId: form.inputProductId,
      batchNumber: form.batchNumber.trim(),
      expiryDate: form.expiryDate || null,
      quantity,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Store Batch Intake"
      description="Record opening or unlinked store stock as a batch. This posts input stock inward for the selected store."
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} isLoading={isLoading}>
            Record Batch
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select
          label="Store"
          required
          size="sm"
          value={form.storeId}
          onChange={(event) => setForm((prev) => ({ ...prev, storeId: String(event.target.value) }))}
          options={[
            { value: '', label: 'Select store' },
            ...stores.map((store) => ({ value: store.id, label: store.label })),
          ]}
        />
        <Select
          label="Product"
          required
          size="sm"
          value={form.inputProductId}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, inputProductId: String(event.target.value) }))
          }
          options={[
            { value: '', label: 'Select product' },
            ...products.map((product) => ({ value: product.id, label: product.label })),
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Batch number"
            required
            size="sm"
            maxLength={80}
            value={form.batchNumber}
            onChange={(event) => setForm((prev) => ({ ...prev, batchNumber: event.target.value }))}
          />
          <Input
            label="Expiry date"
            type="date"
            size="sm"
            value={form.expiryDate}
            onChange={(event) => setForm((prev) => ({ ...prev, expiryDate: event.target.value }))}
          />
        </div>
        <Input
          label="Quantity"
          required
          type="number"
          min="0.001"
          step="0.001"
          size="sm"
          value={form.quantity}
          onChange={(event) => setForm((prev) => ({ ...prev, quantity: event.target.value }))}
        />
        {form.error && <Alert tone="danger" variant="bordered">{form.error}</Alert>}
      </div>
    </Modal>
  );
}
