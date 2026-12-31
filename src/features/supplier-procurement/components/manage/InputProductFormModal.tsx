import { useMemo, useState } from 'react';
import { Controller } from 'react-hook-form';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  FormField,
  Input,
  Modal,
  Select,
} from '../../../../shared/components';
import { useFpcForm } from '../../../../shared/forms/useFpcForm';
import { useApiErrorHandler } from '../../../../shared/forms/useApiErrorHandler';
import { useGetBusinessCatalogQuery } from '../../../onboarding/api/businessCatalogApi';
import {
  useCreateInputProductMutation,
  useUpdateInputProductMutation,
} from '../../api/purchaseOrdersApi';
import {
  INPUT_CATEGORY_LABELS,
  INPUT_PRODUCT_CATEGORIES,
  INPUT_UNITS,
} from '../../constants/catalogueCategories';
import {
  inputProductSchema,
  type InputProductFormValues,
} from '../../schemas/inputCatalogue.schema';
import type { InputProductDto } from '../../types/supplierProcurement.types';

export interface InputProductFormModalProps {
  isOpen: boolean;
  product?: InputProductDto | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function InputProductFormModal({
  isOpen,
  product,
  onClose,
  onSaved,
}: InputProductFormModalProps) {
  const isEditing = Boolean(product);
  const { resolveErrorMessage } = useApiErrorHandler();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: businessCatalog, isLoading: isCommoditiesLoading } =
    useGetBusinessCatalogQuery();

  const [createInputProduct, { isLoading: isCreating }] =
    useCreateInputProductMutation();
  const [updateInputProduct, { isLoading: isUpdating }] =
    useUpdateInputProductMutation();
  const isSubmitting = isCreating || isUpdating;

  const defaultValues = useMemo<InputProductFormValues>(
    () => ({
      commodityId: product?.commodityId ?? '',
      name: product?.name ?? '',
      category: product?.category ?? 'Fertiliser',
      unit: product?.unit ?? 'bag',
      packDescription: product?.packDescription ?? '',
      isActive: product?.isActive ?? true,
      isBatchTracked: product?.isBatchTracked ?? true,
      isExpiryTracked: product?.isExpiryTracked ?? false,
      isManufacturingDateTracked: product?.isManufacturingDateTracked ?? false,
    }),
    [product]
  );

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useFpcForm<InputProductFormValues>({
    schema: inputProductSchema,
    defaultValues,
  });

  const commodityOptions = useMemo(() => {
    const list = (businessCatalog?.commodities ?? []).filter(
      (c) =>
        c.isActive &&
        (c.itemKind === 'INPUT_SUPPLY' ||
          c.itemKind === 'SERVICE_EQUIPMENT' ||
          c.id === product?.commodityId)
    );
    return [
      {
        value: '',
        label: isCommoditiesLoading
          ? 'Loading active commodities...'
          : 'Select an active commodity...',
      },
      ...list.map((c) => ({
        value: c.id,
        label: c.displayName,
      })),
    ];
  }, [businessCatalog?.commodities, isCommoditiesLoading, product?.commodityId]);

  const categoryOptions = useMemo(
    () =>
      INPUT_PRODUCT_CATEGORIES.map((cat) => ({
        value: cat,
        label: INPUT_CATEGORY_LABELS[cat],
      })),
    []
  );

  const unitOptions = useMemo(
    () =>
      INPUT_UNITS.map((unit) => ({
        value: unit,
        label: unit,
      })),
    []
  );

  const onSubmit = async (values: InputProductFormValues) => {
    setSubmitError(null);
    try {
      if (product) {
        await updateInputProduct({
          id: product.id,
          body: {
            commodityId: values.commodityId,
            name: values.name.trim(),
            category: values.category,
            unit: values.unit,
            packDescription: values.packDescription.trim(),
            isActive: values.isActive,
            isBatchTracked: values.isBatchTracked,
            isExpiryTracked: values.isExpiryTracked,
            isManufacturingDateTracked: values.isManufacturingDateTracked,
          },
        }).unwrap();
        onSaved?.(`Updated input product "${values.name.trim()}".`);
      } else {
        await createInputProduct({
          commodityId: values.commodityId,
          name: values.name.trim(),
          category: values.category,
          unit: values.unit,
          packDescription: values.packDescription.trim(),
          isBatchTracked: values.isBatchTracked,
          isExpiryTracked: values.isExpiryTracked,
          isManufacturingDateTracked: values.isManufacturingDateTracked,
        }).unwrap();
        onSaved?.(`Created input product "${values.name.trim()}".`);
      }
      onClose();
    } catch (err) {
      setSubmitError(
        resolveErrorMessage(err, 'Failed to save input product.')
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Input Product' : 'Add Input Product'}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <Alert tone="danger" title="Save failed">
            {submitError}
          </Alert>
        )}

        <FormField
          label="Global Commodity"
          required
          error={errors.commodityId?.message}
          helperText="Only active Agri-Input / Equipment commodities are listed. GST rates configured by TSF Admin for the selected Global Commodity apply automatically."
        >
          <Select
            options={commodityOptions}
            disabled={isCommoditiesLoading || isSubmitting}
            {...register('commodityId')}
          />
        </FormField>

        {isEditing && product && (
          <div className="flex items-center justify-between rounded-lg border border-default px-3 py-2 text-xs">
            <span className="text-secondary">System-generated SKU</span>
            <Badge variant="neutral" size="sm">
              {product.sku}
            </Badge>
          </div>
        )}

        <FormField label="Product Name" required error={errors.name?.message}>
          <Input
            placeholder="e.g. Neem Coated Urea 45 kg"
            disabled={isSubmitting}
            {...register('name')}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Category"
            required
            error={errors.category?.message}
          >
            <Select
              options={categoryOptions}
              disabled={isSubmitting}
              {...register('category')}
            />
          </FormField>

          <FormField label="Unit" required error={errors.unit?.message}>
            <Select
              options={unitOptions}
              disabled={isSubmitting}
              {...register('unit')}
            />
          </FormField>
        </div>

        <FormField
          label="Pack Description"
          required
          error={errors.packDescription?.message}
        >
          <Input
            placeholder="e.g. 45 kg HDPE Bag"
            disabled={isSubmitting}
            {...register('packDescription')}
          />
        </FormField>

        <div className="rounded-lg border border-default p-3 space-y-2">
          <div>
            <p className="text-xs font-semibold text-primary">
              Goods Receipt Tracking Configuration
            </p>
            <p className="text-[11px] text-secondary">
              Controls which batch and date fields are required when receiving this product from suppliers.
            </p>
          </div>
          <Controller
            control={control}
            name="isBatchTracked"
            render={({ field }) => (
              <Checkbox
                size="sm"
                label="Track batch numbers on goods receipt"
                checked={Boolean(field.value)}
                disabled={isSubmitting}
                onChange={(e) => field.onChange(e.target.checked)}
                labelClassName="text-sm text-primary"
              />
            )}
          />
          <Controller
            control={control}
            name="isExpiryTracked"
            render={({ field }) => (
              <Checkbox
                size="sm"
                label="Track expiry date on goods receipt"
                checked={Boolean(field.value)}
                disabled={isSubmitting}
                onChange={(e) => field.onChange(e.target.checked)}
                labelClassName="text-sm text-primary"
              />
            )}
          />
          <Controller
            control={control}
            name="isManufacturingDateTracked"
            render={({ field }) => (
              <Checkbox
                size="sm"
                label="Track manufacturing date on goods receipt"
                checked={Boolean(field.value)}
                disabled={isSubmitting}
                onChange={(e) => field.onChange(e.target.checked)}
                labelClassName="text-sm text-primary"
              />
            )}
          />
        </div>

        {isEditing && (
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Checkbox
                size="sm"
                label="Product is active and visible in purchase catalogue"
                checked={Boolean(field.value)}
                disabled={isSubmitting}
                onChange={(e) => field.onChange(e.target.checked)}
                labelClassName="text-sm text-primary"
              />
            )}
          />
        )}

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
            {isEditing ? 'Save Changes' : 'Create Product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
