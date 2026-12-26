import React, { useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '../../../shared/components';
import {
  useGetInventoryCommoditiesQuery,
  usePostStockInMutation,
  usePostStockOutMutation,
} from '../api/inventoryApi';
import { useInventoryGodownOptions } from '../hooks/useInventoryGodownOptions';
import type { InventoryMovementDto } from '../types/inventory.types';
import {
  createIdempotencyKey,
  extractApiErrorMessage,
  formatInventoryQuantity,
} from '../utils/inventoryFormat';

export type StockMovementMode = 'adjust' | 'stock-in' | 'stock-out';

interface StockMovementModalProps {
  isOpen: boolean;
  mode: StockMovementMode;
  initialCommodityId?: string;
  onClose: () => void;
  onPosted?: (movement: InventoryMovementDto) => void;
}

interface MovementFormState {
  commodityId: string;
  movementType: 'StockIn' | 'StockOut';
  storeId: string;
  quantity: string;
  remarks: string;
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  mode,
  initialCommodityId,
  onClose,
  onPosted,
}) => {
  const [form, setForm] = useState<MovementFormState>({
    commodityId: initialCommodityId ?? '',
    movementType: 'StockIn',
    storeId: '',
    quantity: '',
    remarks: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => createIdempotencyKey('inv'));

  const {
    data: register,
    isLoading: isCommoditiesLoading,
    isError: isCommoditiesError,
    refetch: refetchCommodities,
  } = useGetInventoryCommoditiesQuery({ pageNumber: 1, pageSize: 100 }, { skip: !isOpen });
  const godownOptions = useInventoryGodownOptions({
    activeOnly: true,
    skip: !isOpen,
  });
  const [postStockIn, { isLoading: isPostingIn }] = usePostStockInMutation();
  const [postStockOut, { isLoading: isPostingOut }] = usePostStockOutMutation();
  const isLoading = isPostingIn || isPostingOut;

  const commodities = register?.items ?? [];
  const stores = godownOptions.godowns;
  const selectedCommodity = commodities.find((item) => item.commodityId === form.commodityId);

  const patchForm = (patch: Partial<MovementFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const commodityOptions = commodities.map((item) => ({
    value: item.commodityId,
    label: `${item.name} (${item.code}) · ${formatInventoryQuantity(item.onHandQuantity)} kg`,
  }));

  const storeOptions = godownOptions.godowns.map((godown) => ({
    value: godown.storeId,
    label: `${godown.storeName} · ${godown.storeCode}`,
  }));

  const effectiveType =
    mode === 'stock-in' ? 'StockIn' : mode === 'stock-out' ? 'StockOut' : form.movementType;

  const title =
    mode === 'stock-in'
      ? 'Stock IN'
      : mode === 'stock-out'
        ? 'Stock OUT'
        : 'New Stock Adjustment';

  const description =
    effectiveType === 'StockIn'
      ? 'Add commodity stock to a godown.'
      : 'Remove unreserved commodity stock from a godown. Reserved stock is protected.';

  const postMessage = effectiveType === 'StockIn' ? 'Post Stock IN' : 'Post Stock OUT';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const quantity = Number(form.quantity);
    if (!form.commodityId) {
      setError('Select a commodity.');
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    const remarks = form.remarks.trim() || undefined;

    try {
      let movement: InventoryMovementDto;
      if (effectiveType === 'StockIn') {
        if (!form.storeId) {
          setError('Select a godown.');
          return;
        }
        movement = await postStockIn({
          commodityId: form.commodityId,
          storeId: form.storeId,
          quantityKg: quantity,
          remarks,
          idempotencyKey,
        }).unwrap();
      } else {
        if (!form.storeId) {
          setError('Select a godown.');
          return;
        }
        movement = await postStockOut({
          commodityId: form.commodityId,
          storeId: form.storeId,
          quantityKg: quantity,
          remarks,
          idempotencyKey,
        }).unwrap();
      }
      onPosted?.(movement);
      onClose();
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Could not post the stock movement.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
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
            {postMessage}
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
              label="Commodity"
              required
              value={form.commodityId}
              onChange={(e) => patchForm({ commodityId: String(e.target.value) })}
              options={commodityOptions}
              placeholder={commodities.length === 0 ? 'No commodities available' : 'Select commodity'}
              disabled={commodities.length === 0}
              isLoading={isCommoditiesLoading}
              loadError={isCommoditiesError ? 'Could not load commodities.' : null}
              onRetry={() => {
                void refetchCommodities();
              }}
              emptyMessage="No commodities available"
              searchable
            />
            {selectedCommodity && (
              <p className="inventory-modal-note mt-2">
                On hand {formatInventoryQuantity(selectedCommodity.onHandQuantity)} kg · Reserved{' '}
                {formatInventoryQuantity(selectedCommodity.reservedQuantity)} kg · Available{' '}
                {formatInventoryQuantity(selectedCommodity.availableQuantity)} kg
              </p>
            )}
          </div>

          {mode === 'adjust' && (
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
          )}

          <Select
            label="Godown"
            required
            value={form.storeId}
            onChange={(e) => patchForm({ storeId: String(e.target.value) })}
            options={storeOptions}
            placeholder={stores.length === 0 ? 'No active godowns' : 'Select godown'}
            disabled={stores.length === 0}
            isLoading={godownOptions.isLoading}
            loadError={godownOptions.isError ? 'Could not load godowns.' : null}
            onRetry={() => {
              void godownOptions.refetch();
            }}
            emptyMessage="No active godowns"
          />

          <Input
            label="Quantity (kg)"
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
              label="Remarks"
              value={form.remarks}
              onChange={(e) => patchForm({ remarks: e.target.value })}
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
