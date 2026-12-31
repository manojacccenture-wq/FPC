import { useMemo, useState } from 'react';
import { Controller } from 'react-hook-form';
import {
  Alert,
  Button,
  Checkbox,
  FormField,
  Input,
  Modal,
  Select,
} from '../../../../../shared/components';
import { useApiErrorHandler } from '../../../../../shared/forms/useApiErrorHandler';
import { useFpcForm } from '../../../../../shared/forms/useFpcForm';
import { getLocalTodayIso } from '../../../../../shared/utils/date';
import {
  useCreateCommodityTaxConfigMutation,
  useUpdateCommodityTaxConfigMutation,
  type CatalogCommodityDto,
  type CommodityItemKind,
  type CommodityTaxConfigDetailDto,
} from '../../../../../features/onboarding/api/businessCatalogApi';

const ITEM_KIND_LABELS: Record<CommodityItemKind, string> = {
  PRODUCE: 'Produce',
  PROCESSED_PRODUCT: 'Processed',
  LIVESTOCK_PRODUCT: 'Livestock',
  INPUT_SUPPLY: 'Agri-Input / Seed',
  SERVICE_EQUIPMENT: 'Machinery / Service',
};

type ItemKindScopeFilter = 'ALL' | 'INPUT' | 'PRODUCE';
import {
  taxConfigSchema,
  type TaxConfigFormValues,
} from '../schemas/taxConfig.schema';

export interface TaxConfigModalProps {
  isOpen: boolean;
  taxConfig?: CommodityTaxConfigDetailDto | null;
  commodities: CatalogCommodityDto[];
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function TaxConfigModal({
  isOpen,
  taxConfig,
  commodities,
  onClose,
  onSaved,
}: TaxConfigModalProps) {
  const isEditing = Boolean(taxConfig);
  const { resolveErrorMessage } = useApiErrorHandler();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [kindScope, setKindScope] = useState<ItemKindScopeFilter>('ALL');

  const [createTaxConfig, { isLoading: isCreating }] =
    useCreateCommodityTaxConfigMutation();
  const [updateTaxConfig, { isLoading: isUpdating }] =
    useUpdateCommodityTaxConfigMutation();
  const isSubmitting = isCreating || isUpdating;

  const defaultValues = useMemo<TaxConfigFormValues>(
    () => ({
      commodityId: taxConfig?.commodityId ?? '',
      cgstRatePercent: taxConfig?.cgstRatePercent ?? 0,
      sgstRatePercent: taxConfig?.sgstRatePercent ?? 0,
      igstRatePercent: taxConfig?.igstRatePercent ?? 0,
      effectiveFromDate: taxConfig?.effectiveFromDate ?? getLocalTodayIso(),
      effectiveToDate: taxConfig?.effectiveToDate ?? '',
      isActive: taxConfig?.isActive ?? true,
    }),
    [taxConfig]
  );

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useFpcForm<TaxConfigFormValues>({
    schema: taxConfigSchema,
    defaultValues,
  });

  const commodityOptions = useMemo(() => {
    const filtered = commodities
      .filter((c) => c.isActive || c.id === taxConfig?.commodityId)
      .filter((c) => {
        if (c.id === taxConfig?.commodityId || kindScope === 'ALL') return true;
        if (kindScope === 'INPUT') {
          return c.itemKind === 'INPUT_SUPPLY' || c.itemKind === 'SERVICE_EQUIPMENT';
        }
        return (
          c.itemKind === 'PRODUCE' ||
          c.itemKind === 'PROCESSED_PRODUCT' ||
          c.itemKind === 'LIVESTOCK_PRODUCT'
        );
      })
      .map((c) => ({
        value: c.id,
        label: `${c.displayName} (${c.code}) · ${ITEM_KIND_LABELS[c.itemKind] ?? c.itemKind}`,
      }));

    if (
      taxConfig &&
      !filtered.some((opt) => opt.value === taxConfig.commodityId)
    ) {
      filtered.unshift({
        value: taxConfig.commodityId,
        label: `${taxConfig.commodityName} (${taxConfig.commodityCode})`,
      });
    }

    return [{ value: '', label: 'Select a commodity...' }, ...filtered];
  }, [commodities, kindScope, taxConfig]);

  const onSubmit = async (values: TaxConfigFormValues) => {
    setSubmitError(null);
    const body = {
      commodityId: values.commodityId,
      cgstRatePercent: values.cgstRatePercent,
      sgstRatePercent: values.sgstRatePercent,
      igstRatePercent: values.igstRatePercent,
      effectiveFromDate: values.effectiveFromDate,
      effectiveToDate: values.effectiveToDate?.trim() || null,
      isActive: values.isActive,
    };

    try {
      if (taxConfig) {
        await updateTaxConfig({ id: taxConfig.id, body }).unwrap();
        onSaved?.('GST configuration updated.');
      } else {
        await createTaxConfig(body).unwrap();
        onSaved?.('GST configuration created.');
      }
      onClose();
    } catch (err) {
      setSubmitError(
        resolveErrorMessage(err, 'Failed to save GST configuration.')
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit GST / Tax Configuration' : 'Add GST / Tax Configuration'}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <Alert tone="danger" title="Save failed">
            {submitError}
          </Alert>
        )}

        <FormField label="Commodity Category Filter">
          <Select
            options={[
              { value: 'ALL', label: 'All Global Commodities' },
              {
                value: 'INPUT',
                label: 'Agri-Input & Equipment (Supplier Procurement / Flow 03)',
              },
              {
                value: 'PRODUCE',
                label: 'Produce & Processed (Farmer Purchase & Buyer Sales)',
              },
            ]}
            value={kindScope}
            disabled={isSubmitting}
            onChange={(e) => setKindScope(e.target.value as ItemKindScopeFilter)}
          />
        </FormField>

        <FormField
          label="Global Commodity"
          required
          error={errors.commodityId?.message}
        >
          <Select
            options={commodityOptions}
            disabled={isSubmitting}
            {...register('commodityId')}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField
            label="CGST (%)"
            required
            error={errors.cgstRatePercent?.message}
          >
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              disabled={isSubmitting}
              {...register('cgstRatePercent', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            label="SGST (%)"
            required
            error={errors.sgstRatePercent?.message}
          >
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              disabled={isSubmitting}
              {...register('sgstRatePercent', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            label="IGST (%)"
            required
            error={errors.igstRatePercent?.message}
          >
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              disabled={isSubmitting}
              {...register('igstRatePercent', { valueAsNumber: true })}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Effective From"
            required
            error={errors.effectiveFromDate?.message}
          >
            <Input
              type="date"
              disabled={isSubmitting}
              {...register('effectiveFromDate')}
            />
          </FormField>

          <FormField
            label="Effective To (optional)"
            error={errors.effectiveToDate?.message}
          >
            <Input
              type="date"
              disabled={isSubmitting}
              {...register('effectiveToDate')}
            />
          </FormField>
        </div>

        <Controller
          control={control}
          name="isActive"
          render={({ field }) => (
            <Checkbox
              size="sm"
              label="Active GST configuration"
              checked={Boolean(field.value)}
              disabled={isSubmitting}
              onChange={(e) => field.onChange(e.target.checked)}
              labelClassName="text-sm text-primary"
            />
          )}
        />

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
            {isEditing ? 'Save Changes' : 'Save GST Rate'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
