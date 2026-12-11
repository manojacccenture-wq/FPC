import React from 'react';
import { Controller } from 'react-hook-form';
import {
  Button,
  Card,
  DatePicker,
  FormField,
  Input,
  Select,
} from '../../../shared/components';
import { useFpcForm } from '../../../shared/forms/useFpcForm';
import { LgdStateDistrictFields } from '../../locations/components/LgdStateDistrictFields';
import {
  STORE_CAPACITY_UNIT_OPTIONS,
  STORE_PREMISES_OPTIONS,
  STORE_STATUS_OPTIONS,
  STORE_TYPE_OPTIONS,
} from '../constants/storeOptions';
import { storeFormSchema, type StoreFormValues } from '../schemas/store.schema';
import type { CreateStoreRequest, StoreDetailsDto } from '../types/store.types';

interface StoreFormProps {
  mode: 'create' | 'edit';
  initialData?: StoreDetailsDto;
  suggestedCode?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: CreateStoreRequest) => Promise<void> | void;
  onCancel: () => void;
}

const KNOWN_PREMISES = new Set(
  STORE_PREMISES_OPTIONS.filter((o) => o.value !== 'Other').map((o) => o.value)
);

export const StoreForm: React.FC<StoreFormProps> = ({
  mode,
  initialData,
  suggestedCode,
  isSubmitting = false,
  onSubmit,
  onCancel,
}) => {
  const initialPremises = initialData?.premisesType?.trim() || '';
  const isCustomPremises = initialPremises !== '' && !KNOWN_PREMISES.has(initialPremises);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useFpcForm<StoreFormValues>({
    schema: storeFormSchema,
    defaultValues: {
      storeName: initialData?.storeName ?? '',
      storeCode: initialData?.storeCode ?? suggestedCode ?? '',
      storeType: initialData?.storeType ?? 'Retail',
      addressLine: initialData?.addressLine ?? '',
      stateCode: initialData?.stateCode ?? 0,
      districtCode: initialData?.districtCode ?? 0,
      state: initialData?.state ?? '',
      district: initialData?.district ?? '',
      pinCode: initialData?.pinCode ?? '',
      managerName: initialData?.managerName ?? '',
      contactNumber: initialData?.contactNumber ?? '',
      email: initialData?.email ?? '',
      openingDate: initialData?.openingDate ?? new Date().toISOString().slice(0, 10),
      capacityValue: initialData?.capacityValue ?? '',
      capacityUnit: initialData?.capacityUnit ?? 'metric tonnes',
      premisesOption: isCustomPremises ? 'Other' : initialPremises,
      customPremises: isCustomPremises ? initialPremises : '',
      status: initialData?.status ?? 'Active',
    },
  });

  const selectedPremisesOption = watch('premisesOption');

  const handleFormSubmit = handleSubmit(async (values) => {
    const premisesType =
      values.premisesOption === 'Other'
        ? values.customPremises?.trim() || null
        : values.premisesOption?.trim() || null;

    const capacityNum =
      values.capacityValue === '' || values.capacityValue === undefined
        ? null
        : Number(values.capacityValue);

    await onSubmit({
      storeName: values.storeName.trim(),
      storeCode: values.storeCode?.trim() || suggestedCode || undefined,
      storeType: values.storeType,
      addressLine: values.addressLine.trim(),
      stateCode: Number(values.stateCode),
      districtCode: Number(values.districtCode),
      state: values.state?.trim() || undefined,
      district: values.district?.trim() || undefined,
      pinCode: values.pinCode.trim(),
      managerName: values.managerName.trim(),
      contactNumber: values.contactNumber.trim(),
      email: values.email.trim(),
      openingDate: values.openingDate,
      capacityValue: capacityNum,
      capacityUnit: capacityNum !== null ? values.capacityUnit || 'metric tonnes' : null,
      premisesType,
      status: values.status,
    });
  });

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Basic Store Information</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Provide the registered name and location of the store.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Store Name" required error={errors.storeName?.message}>
            <Input
              {...register('storeName')}
              placeholder="e.g., Jajpur Central"
              error={Boolean(errors.storeName)}
            />
          </FormField>

          <FormField
            label="Store Code"
            error={errors.storeCode?.message}
            helperText="Leave blank to auto-generate sequentially"
          >
            <Input
              {...register('storeCode')}
              placeholder={suggestedCode || 'STR-001'}
              error={Boolean(errors.storeCode)}
            />
          </FormField>

          <FormField label="Store Type" required error={errors.storeType?.message}>
            <Select {...register('storeType')} error={Boolean(errors.storeType)}>
              {STORE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Store Address" required error={errors.addressLine?.message}>
            <Input
              {...register('addressLine')}
              placeholder="Plot 18, Market Road"
              error={Boolean(errors.addressLine)}
            />
          </FormField>

          <LgdStateDistrictFields
            control={control}
            setValue={setValue}
            stateCodeName="stateCode"
            stateNameField="state"
            districtCodeName="districtCode"
            districtNameField="district"
            stateId="store-state"
            districtId="store-district"
            stateError={errors.stateCode?.message}
            districtError={errors.districtCode?.message}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="PIN Code" required error={errors.pinCode?.message}>
            <Input
              {...register('pinCode')}
              maxLength={6}
              inputMode="numeric"
              placeholder="755001"
              error={Boolean(errors.pinCode)}
            />
          </FormField>
        </div>
      </Card>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Store Contact Information</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Primary point of contact for this store.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Store Manager Name" required error={errors.managerName?.message}>
            <Input
              {...register('managerName')}
              placeholder="e.g., Ramesh Sahu"
              error={Boolean(errors.managerName)}
            />
          </FormField>

          <FormField label="Contact Number" required error={errors.contactNumber?.message}>
            <Input
              {...register('contactNumber')}
              maxLength={10}
              inputMode="numeric"
              placeholder="10-digit mobile number"
              error={Boolean(errors.contactNumber)}
            />
          </FormField>

          <FormField label="Email Address" required error={errors.email?.message}>
            <Input
              {...register('email')}
              type="email"
              placeholder="store@fpc.in"
              error={Boolean(errors.email)}
            />
          </FormField>
        </div>
      </Card>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Operational Information</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Define when the store starts operating and its capacity.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Opening Date" required error={errors.openingDate?.message}>
            <Controller
              control={control}
              name="openingDate"
              render={({ field }) => (
                <DatePicker
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  error={Boolean(errors.openingDate)}
                />
              )}
            />
          </FormField>

          <FormField label="Store Capacity" error={errors.capacityValue?.message}>
            <div className="grid grid-cols-[1fr_130px] gap-2">
              <Input
                {...register('capacityValue', {
                  // The input yields a string; convert at the field boundary so the schema stays numeric.
                  setValueAs: (value: unknown) =>
                    value === '' || value === null || value === undefined ? '' : Number(value),
                })}
                type="number"
                min={0}
                step="0.01"
                placeholder="500"
                error={Boolean(errors.capacityValue)}
              />
              <Select {...register('capacityUnit')}>
                {STORE_CAPACITY_UNIT_OPTIONS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </Select>
            </div>
          </FormField>

          <FormField label="Store Status" required error={errors.status?.message}>
            <Select {...register('status')} error={Boolean(errors.status)}>
              {STORE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Premises (Optional)" error={errors.premisesOption?.message}>
            <Select {...register('premisesOption')}>
              <option value="">Select premises type</option>
              {STORE_PREMISES_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          {selectedPremisesOption === 'Other' && (
            <FormField
              label="Specify Premises"
              required
              error={errors.customPremises?.message}
            >
              <Input
                {...register('customPremises')}
                placeholder="Enter premises arrangement"
                error={Boolean(errors.customPremises)}
              />
            </FormField>
          )}
        </div>
      </Card>

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          {mode === 'create' ? 'Create Store' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
};
