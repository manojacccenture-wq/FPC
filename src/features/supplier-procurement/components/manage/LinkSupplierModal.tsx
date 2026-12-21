import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
} from '../../../../shared/components';
import { useFpcForm } from '../../../../shared/forms/useFpcForm';
import { useApiErrorHandler } from '../../../../shared/forms/useApiErrorHandler';
import { SupplierLookupSelect } from '../../../business-partners/components/lookup/SupplierLookupSelect';
import { useLinkInputProductSupplierMutation } from '../../api/purchaseOrdersApi';
import {
  linkSupplierSchema,
  type LinkSupplierFormValues,
} from '../../schemas/inputCatalogue.schema';
import type {
  InputProductDto,
  InputProductSupplierDto,
} from '../../types/supplierProcurement.types';

export interface LinkSupplierModalProps {
  isOpen: boolean;
  product: InputProductDto;
  existingLink?: InputProductSupplierDto | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function LinkSupplierModal({
  isOpen,
  product,
  existingLink,
  onClose,
  onSaved,
}: LinkSupplierModalProps) {
  const isEditing = Boolean(existingLink);
  const { resolveErrorMessage } = useApiErrorHandler();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [linkSupplier, { isLoading: isSubmitting }] =
    useLinkInputProductSupplierMutation();

  const defaultValues = useMemo<LinkSupplierFormValues>(
    () => ({
      supplierId: existingLink?.supplierId ?? '',
      supplierSku: existingLink?.supplierSku ?? product.sku,
      unitPrice: existingLink?.unitPrice ?? 0,
      isPreferred: existingLink?.isPreferred ?? product.supplierLinks.length === 0,
    }),
    [existingLink, product]
  );

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useFpcForm<LinkSupplierFormValues>({
    schema: linkSupplierSchema,
    defaultValues,
  });

  const watchedSupplierId = watch('supplierId');

  const existingSupplierFallback = useMemo(
    () =>
      existingLink
        ? {
            value: existingLink.supplierId,
            label: `${existingLink.supplierName} (${existingLink.supplierCode})`,
          }
        : null,
    [existingLink]
  );

  const onSubmit = async (values: LinkSupplierFormValues) => {
    setSubmitError(null);
    try {
      await linkSupplier({
        productId: product.id,
        body: {
          supplierId: values.supplierId,
          supplierSku: values.supplierSku?.trim() || null,
          unitPrice: values.unitPrice,
          isPreferred: values.isPreferred,
        },
      }).unwrap();
      onSaved?.(`Saved supplier pricing for "${product.name}".`);
      onClose();
    } catch (err) {
      setSubmitError(
        resolveErrorMessage(err, 'Failed to save supplier link.')
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? `Update Supplier Price · ${product.name}`
          : `Link Supplier · ${product.name}`
      }
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <Alert tone="danger" title="Save failed">
            {submitError}
          </Alert>
        )}

        <FormField
          label="Active FPC Supplier"
          required
          error={errors.supplierId?.message}
        >
          <SupplierLookupSelect
            variant="directory"
            status="Active"
            value={watchedSupplierId ?? ''}
            selectedOptionFallback={existingSupplierFallback}
            onChange={(nextSupplierId) =>
              setValue('supplierId', nextSupplierId, { shouldValidate: true, shouldDirty: true })
            }
            placeholder="Select an active supplier..."
            disabled={isSubmitting || isEditing}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label={`Unit Price (₹ per ${product.unit})`}
            required
            error={errors.unitPrice?.message}
          >
            <Input
              type="number"
              step="0.01"
              min="0.01"
              disabled={isSubmitting}
              {...register('unitPrice', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            label="Supplier SKU"
            error={errors.supplierSku?.message}
          >
            <Input
              placeholder={product.sku}
              disabled={isSubmitting}
              {...register('supplierSku')}
            />
          </FormField>
        </div>

        <label className="flex items-center gap-2 text-sm text-primary cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-default"
            disabled={isSubmitting}
            {...register('isPreferred')}
          />
          <span>Set as preferred supplier for catalogue default pricing</span>
        </label>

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
            {isEditing ? 'Update Offer' : 'Save Supplier Link'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
