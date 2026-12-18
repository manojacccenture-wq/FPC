import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
  Select,
} from '../../../../shared/components';
import { useFpcForm } from '../../../../shared/forms/useFpcForm';
import { useApiErrorHandler } from '../../../../shared/forms/useApiErrorHandler';
import { useAddInputProductBatchMutation } from '../../api/purchaseOrdersApi';
import {
  addBatchSchema,
  type AddBatchFormValues,
} from '../../schemas/inputCatalogue.schema';
import type {
  InputProductBatchDto,
  InputProductDto,
} from '../../types/supplierProcurement.types';

export interface AddBatchModalProps {
  isOpen: boolean;
  product: InputProductDto;
  existingBatch?: InputProductBatchDto | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function AddBatchModal({
  isOpen,
  product,
  existingBatch,
  onClose,
  onSaved,
}: AddBatchModalProps) {
  const isEditing = Boolean(existingBatch);
  const { resolveErrorMessage } = useApiErrorHandler();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [addBatch, { isLoading: isSubmitting }] =
    useAddInputProductBatchMutation();

  const defaultSupplierId = useMemo(() => {
    if (existingBatch?.supplierId) return existingBatch.supplierId;
    const preferred = product.supplierLinks.find((l) => l.isPreferred);
    return preferred?.supplierId ?? (product.supplierLinks.length === 1 ? product.supplierLinks[0].supplierId : '');
  }, [existingBatch?.supplierId, product.supplierLinks]);

  const defaultValues = useMemo<AddBatchFormValues>(
    () => ({
      supplierId: defaultSupplierId,
      batchNumber: existingBatch?.batchNumber ?? '',
      expiryDate: existingBatch?.expiryDate ?? '',
      availableQuantity: existingBatch?.availableQuantity ?? 0,
    }),
    [defaultSupplierId, existingBatch]
  );

  const supplierOptions = useMemo(
    () => [
      { value: '', label: 'Shared / All Linked Suppliers' },
      ...product.supplierLinks.map((link) => ({
        value: link.supplierId,
        label: `${link.supplierName} (${link.supplierCode})`,
      })),
    ],
    [product.supplierLinks]
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useFpcForm<AddBatchFormValues>({
    schema: addBatchSchema,
    defaultValues,
  });

  const onSubmit = async (values: AddBatchFormValues) => {
    setSubmitError(null);
    try {
      await addBatch({
        productId: product.id,
        body: {
          supplierId: values.supplierId?.trim() || null,
          batchNumber: values.batchNumber.trim(),
          expiryDate: values.expiryDate?.trim() || null,
          availableQuantity: values.availableQuantity,
        },
      }).unwrap();
      onSaved?.(`Saved batch "${values.batchNumber.trim()}" for "${product.name}".`);
      onClose();
    } catch (err) {
      setSubmitError(resolveErrorMessage(err, 'Failed to save batch.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? `Update Batch · ${product.name}`
          : `Add Batch · ${product.name}`
      }
      size="sm"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <Alert tone="danger" title="Save failed">
            {submitError}
          </Alert>
        )}

        <FormField
          label="Supplier (Optional)"
          error={errors.supplierId?.message}
        >
          <Select
            options={supplierOptions}
            disabled={isSubmitting}
            {...register('supplierId')}
          />
        </FormField>

        <FormField
          label="Batch Number"
          required
          error={errors.batchNumber?.message}
        >
          <Input
            placeholder="e.g. BATCH-2026-01"
            disabled={isSubmitting || isEditing}
            {...register('batchNumber')}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label={`Available Qty (${product.unit})`}
            required
            error={errors.availableQuantity?.message}
          >
            <Input
              type="number"
              step="0.001"
              min="0"
              disabled={isSubmitting}
              {...register('availableQuantity', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            label="Expiry Date (optional)"
            error={errors.expiryDate?.message}
          >
            <Input
              type="date"
              disabled={isSubmitting}
              {...register('expiryDate')}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isSubmitting}
          >
            {isEditing ? 'Update Batch' : 'Save Batch'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
