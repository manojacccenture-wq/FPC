import React, { useState } from 'react';
import { Button, Input, Modal, Select } from '../../../shared/components';
import {
  useCreateInventoryItemMutation,
  useUpdateInventoryItemMutation,
} from '../api/inventoryApi';
import type { InventoryItemDto, InventoryItemType } from '../types/inventory.types';

interface StoreOption {
  id: string;
  storeName: string;
  storeCode: string;
}

interface InventoryItemModalProps {
  isOpen: boolean;
  itemType: InventoryItemType;
  item?: InventoryItemDto | null;
  stores: StoreOption[];
  onClose: () => void;
}

interface ItemFormState {
  name: string;
  category: string;
  unit: string;
  unitPrice: string;
  lowStockThreshold: string;
  openingQuantity: string;
  storeId: string;
  isActive: boolean;
}

const INITIAL_FORM: ItemFormState = {
  name: '',
  category: '',
  unit: 'kg',
  unitPrice: '0',
  lowStockThreshold: '0',
  openingQuantity: '0',
  storeId: '',
  isActive: true,
};

function toFormState(item?: InventoryItemDto | null): ItemFormState {
  if (!item) return INITIAL_FORM;
  return {
    name: item.name,
    category: item.category,
    unit: item.unit,
    unitPrice: String(item.unitPrice),
    lowStockThreshold: String(item.lowStockThreshold),
    openingQuantity: '0',
    storeId: '',
    isActive: item.isActive,
  };
}

function apiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { data?: { message?: string } };
  return apiErr?.data?.message || fallback;
}

export const InventoryItemModal: React.FC<InventoryItemModalProps> = ({
  isOpen,
  itemType,
  item,
  stores,
  onClose,
}) => {
  const isEdit = Boolean(item);
  const [form, setForm] = useState<ItemFormState>(() => toFormState(item));
  const [error, setError] = useState<string | null>(null);

  const [createItem, { isLoading: isCreating }] = useCreateInventoryItemMutation();
  const [updateItem, { isLoading: isUpdating }] = useUpdateInventoryItemMutation();
  const isSaving = isCreating || isUpdating;

  const patchForm = (patch: Partial<ItemFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const storeOptions = stores.map((store) => ({
    value: store.id,
    label: `${store.storeName} · ${store.storeCode}`,
  }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const name = form.name.trim();
    const unit = form.unit.trim();
    const unitPrice = Number(form.unitPrice);
    const lowStockThreshold = Number(form.lowStockThreshold);
    const openingQuantity = Number(form.openingQuantity || '0');

    if (name.length < 2) {
      setError('Item name is required and must be at least 2 characters.');
      return;
    }
    if (!unit) {
      setError('Unit is required.');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setError('Unit price must be zero or greater.');
      return;
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      setError('Low-stock threshold must be zero or greater.');
      return;
    }
    if (!isEdit && (!Number.isFinite(openingQuantity) || openingQuantity < 0)) {
      setError('Opening quantity must be zero or greater.');
      return;
    }
    if (!isEdit && openingQuantity > 0 && !form.storeId) {
      setError('Select a godown when opening quantity is greater than zero.');
      return;
    }

    try {
      if (item) {
        await updateItem({
          id: item.id,
          data: {
            name,
            category: form.category.trim(),
            unit,
            unitPrice,
            lowStockThreshold,
            isActive: form.isActive,
          },
        }).unwrap();
      } else {
        await createItem({
          itemType,
          name,
          category: form.category.trim(),
          unit,
          unitPrice,
          lowStockThreshold,
          openingQuantity,
          storeId: openingQuantity > 0 && form.storeId ? form.storeId : undefined,
          isActive: form.isActive,
        }).unwrap();
      }
      onClose();
    } catch (err: unknown) {
      setError(apiErrorMessage(err, isEdit ? 'Could not update the item.' : 'Could not create the item.'));
    }
  };

  const label = itemType === 'Commodity' ? 'Commodity' : 'Farmer Product';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${label}` : `Add ${label}`}
      description={
        isEdit
          ? 'Update item details. Stock changes are recorded through adjustments and transfers.'
          : 'Add a new inventory item. Opening stock creates an initial Stock IN entry.'
      }
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="inventory-item-form"
            variant="primary"
            size="sm"
            loading={isSaving}
            loadingText="Saving..."
          >
            {isEdit ? 'Save Changes' : `Add ${label}`}
          </Button>
        </>
      }
    >
      <form id="inventory-item-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="inventory-form-error" role="alert">
            {error}
          </p>
        )}

        <div className="inventory-form-grid">
          <Input
            label="Item name"
            required
            value={form.name}
            onChange={(e) => patchForm({ name: e.target.value })}
            placeholder={itemType === 'Commodity' ? 'e.g. Paddy' : 'e.g. Urea'}
            maxLength={150}
          />
          <Input
            label="Category"
            value={form.category}
            onChange={(e) => patchForm({ category: e.target.value })}
            placeholder={itemType === 'Commodity' ? 'e.g. Cereal' : 'e.g. Fertiliser'}
            maxLength={100}
          />
          <Select
            label="Unit"
            required
            value={form.unit}
            onChange={(e) => patchForm({ unit: String(e.target.value) })}
            options={[
              { value: 'kg', label: 'kg' },
              { value: 'quintal', label: 'quintal' },
              { value: 'bag', label: 'bag' },
              { value: 'litre', label: 'litre' },
              { value: 'piece', label: 'piece' },
              { value: 'pack', label: 'pack' },
              { value: 'kit', label: 'kit' },
            ]}
          />
          <Input
            label="Unit value (₹)"
            type="number"
            min={0}
            step="0.01"
            value={form.unitPrice}
            onChange={(e) => patchForm({ unitPrice: e.target.value })}
          />
          <Input
            label="Low-stock threshold"
            type="number"
            min={0}
            step="0.001"
            value={form.lowStockThreshold}
            onChange={(e) => patchForm({ lowStockThreshold: e.target.value })}
            helperText="Items at or below this quantity are shown as low stock. Use 0 to disable."
          />

          {!isEdit && (
            <>
              <Input
                label="Opening quantity"
                type="number"
                min={0}
                step="0.001"
                value={form.openingQuantity}
                onChange={(e) => patchForm({ openingQuantity: e.target.value })}
                helperText="Optional. Recorded as an opening Stock IN movement."
              />
              <Select
                label="Godown for opening stock"
                value={form.storeId}
                onChange={(e) => patchForm({ storeId: String(e.target.value) })}
                options={storeOptions}
                placeholder={stores.length === 0 ? 'No godowns available' : 'Select godown'}
                disabled={stores.length === 0}
              />
            </>
          )}

          <div className="inventory-form-span-full">
            <label className="flex items-center gap-2 text-sm font-medium text-primary">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => patchForm({ isActive: e.target.checked })}
                className="h-4 w-4 rounded border-neutral-300 accent-[#166B4B]"
              />
              Active item
            </label>
          </div>

        </div>
      </form>
    </Modal>
  );
};
