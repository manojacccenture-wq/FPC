import React, { useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '../../../shared/components';
import {
  useCreateInventoryMovementMutation,
  useGetInventoryItemsQuery,
} from '../api/inventoryApi';
import { useGetStoresQuery } from '../../stores/api/storesApi';
import type { InventoryMovementKind } from '../types/inventory.types';
import { formatInventoryQuantity } from '../utils/inventoryFormat';

interface StockMovementModalProps {
  isOpen: boolean;
  mode: 'adjust' | 'transfer';
  initialItemId?: string;
  onClose: () => void;
}

interface MovementFormState {
  itemId: string;
  movementType: 'StockIn' | 'StockOut';
  storeId: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: string;
  note: string;
}

function apiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { data?: { message?: string } };
  return apiErr?.data?.message || fallback;
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  mode,
  initialItemId,
  onClose,
}) => {
  const [form, setForm] = useState<MovementFormState>({
    itemId: initialItemId ?? '',
    movementType: 'StockIn',
    storeId: '',
    fromStoreId: '',
    toStoreId: '',
    quantity: '',
    note: '',
  });
  const [error, setError] = useState<string | null>(null);

  const { data: itemsPage } = useGetInventoryItemsQuery(
    { pageNumber: 1, pageSize: 100 },
    { skip: !isOpen }
  );
  const { data: storesPage } = useGetStoresQuery(
    { pageNumber: 1, pageSize: 100, status: 'Active' },
    { skip: !isOpen }
  );
  const [createMovement, { isLoading }] = useCreateInventoryMovementMutation();

  const items = itemsPage?.items ?? [];
  const stores = storesPage?.items ?? [];
  const selectedItem = items.find((item) => item.id === form.itemId);

  const patchForm = (patch: Partial<MovementFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const itemOptions = items.map((item) => ({
    value: item.id,
    label: `${item.name} (${item.code}) · ${formatInventoryQuantity(item.quantityOnHand)} ${item.unit}`,
  }));

  const storeOptions = stores.map((store) => ({
    value: store.id,
    label: `${store.storeName} · ${store.storeCode}`,
  }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const quantity = Number(form.quantity);
    if (!form.itemId) {
      setError('Select an inventory item.');
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }

    try {
      if (mode === 'adjust') {
        if (!form.storeId) {
          setError('Select a godown.');
          return;
        }
        await createMovement({
          itemId: form.itemId,
          movementType: form.movementType as InventoryMovementKind,
          quantity,
          storeId: form.storeId,
          note: form.note.trim() || undefined,
        }).unwrap();
      } else {
        if (!form.fromStoreId || !form.toStoreId) {
          setError('Select both the source and destination godown.');
          return;
        }
        if (form.fromStoreId === form.toStoreId) {
          setError('Source and destination godown must be different.');
          return;
        }
        await createMovement({
          itemId: form.itemId,
          movementType: 'Transfer',
          quantity,
          fromStoreId: form.fromStoreId,
          toStoreId: form.toStoreId,
          note: form.note.trim() || undefined,
        }).unwrap();
      }
      onClose();
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not post the stock movement.'));
    }
  };

  const isAdjust = mode === 'adjust';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isAdjust ? 'New Stock Adjustment' : 'Transfer Stock'}
      description={
        isAdjust
          ? 'Record stock in or stock out for one godown.'
          : 'Move stock from one godown to another.'
      }
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="inventory-movement-form"
            variant="primary"
            size="sm"
            loading={isLoading}
            loadingText="Posting..."
          >
            {isAdjust ? 'Post Adjustment' : 'Transfer Stock'}
          </Button>
        </>
      }
    >
      <form id="inventory-movement-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="inventory-form-error" role="alert">
            {error}
          </p>
        )}

        <div className="inventory-form-grid">
          <div className="inventory-form-span-full">
            <Select
              label="Inventory item"
              required
              value={form.itemId}
              onChange={(e) => patchForm({ itemId: String(e.target.value) })}
              options={itemOptions}
              placeholder={items.length === 0 ? 'No inventory items available' : 'Select item'}
              disabled={items.length === 0}
              searchable
            />
            {selectedItem && (
              <p className="inventory-modal-note mt-2">
                On hand: {formatInventoryQuantity(selectedItem.quantityOnHand)} {selectedItem.unit}
              </p>
            )}
          </div>

          {isAdjust ? (
            <>
              <Select
                label="Adjustment type"
                required
                value={form.movementType}
                onChange={(e) =>
                  patchForm({ movementType: e.target.value as 'StockIn' | 'StockOut' })
                }
                options={[
                  { value: 'StockIn', label: 'Increase stock (Stock IN)' },
                  { value: 'StockOut', label: 'Decrease stock (Stock OUT)' },
                ]}
              />
              <Select
                label="Godown"
                required
                value={form.storeId}
                onChange={(e) => patchForm({ storeId: String(e.target.value) })}
                options={storeOptions}
                placeholder={stores.length === 0 ? 'No active godowns' : 'Select godown'}
                disabled={stores.length === 0}
              />
            </>
          ) : (
            <>
              <Select
                label="From godown"
                required
                value={form.fromStoreId}
                onChange={(e) => patchForm({ fromStoreId: String(e.target.value) })}
                options={storeOptions}
                placeholder={stores.length === 0 ? 'No active godowns' : 'Select source godown'}
                disabled={stores.length === 0}
              />
              <Select
                label="To godown"
                required
                value={form.toStoreId}
                onChange={(e) => patchForm({ toStoreId: String(e.target.value) })}
                options={storeOptions.map((option) => ({
                  ...option,
                  disabled: option.value === form.fromStoreId,
                }))}
                placeholder={stores.length === 0 ? 'No active godowns' : 'Select destination godown'}
                disabled={stores.length === 0}
              />
            </>
          )}

          <Input
            label={`Quantity${selectedItem ? ` (${selectedItem.unit})` : ''}`}
            required
            type="number"
            min={0.001}
            step="0.001"
            value={form.quantity}
            onChange={(e) => patchForm({ quantity: e.target.value })}
            placeholder="0"
          />

          <div className="inventory-form-span-full">
            <Textarea
              label="Note"
              value={form.note}
              onChange={(e) => patchForm({ note: e.target.value })}
              placeholder="Optional reason or reference"
              maxLength={500}
              rows={2}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
};
