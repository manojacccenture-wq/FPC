import React from 'react';
import {
  type Control,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { FormField, Input, Select, Textarea } from '../../../shared/components';
import { LgdStateDistrictFields } from '../../locations/components/LgdStateDistrictFields';
import { PARTNER_STATUS_OPTIONS } from '../constants/partnerOptions';

interface PartnerIdentityFieldsProps<T extends FieldValues> {
  register: UseFormRegister<T>;
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  errors: FieldErrors<T>;
  nameLabel: string;
  namePlaceholder: string;
  disabled?: boolean;
  onGstinBlur?: (gstin: string) => void;
  roleSpecificFirstField: React.ReactNode;
  roleSpecificBottomFields?: React.ReactNode;
}

export function PartnerIdentityFields<T extends FieldValues>({
  register,
  control,
  setValue,
  errors,
  nameLabel,
  namePlaceholder,
  disabled = false,
  onGstinBlur,
  roleSpecificFirstField,
  roleSpecificBottomFields,
}: PartnerIdentityFieldsProps<T>) {
  const err = errors as Record<string, { message?: string } | undefined>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField label={nameLabel} required error={err.businessName?.message}>
          <Input
            {...register('businessName' as Path<T>)}
            placeholder={namePlaceholder}
            disabled={disabled}
            error={Boolean(err.businessName)}
          />
        </FormField>

        {roleSpecificFirstField}

        <FormField
          label="GSTIN"
          required
          error={err.gstin?.message}
          helperText="15 alphanumeric characters"
        >
          <Input
            {...register('gstin' as Path<T>, {
              onBlur: (e) => onGstinBlur?.(String(e.target.value || '').trim().toUpperCase()),
            })}
            placeholder="Enter 15-character GSTIN"
            maxLength={15}
            disabled={disabled}
            error={Boolean(err.gstin)}
          />
        </FormField>

        <FormField
          label="PAN"
          required
          error={err.pan?.message}
          helperText="10 alphanumeric characters"
        >
          <Input
            {...register('pan' as Path<T>)}
            placeholder="Enter 10-character PAN"
            maxLength={10}
            disabled={disabled}
            error={Boolean(err.pan)}
          />
        </FormField>

        <FormField label="Contact person" required error={err.contactPerson?.message}>
          <Input
            {...register('contactPerson' as Path<T>)}
            placeholder="Enter contact name"
            disabled={disabled}
            error={Boolean(err.contactPerson)}
          />
        </FormField>

        <FormField
          label="Mobile"
          required
          error={err.mobileNumber?.message}
          helperText="10 digits"
        >
          <Input
            {...register('mobileNumber' as Path<T>)}
            placeholder="Enter mobile number"
            maxLength={10}
            inputMode="numeric"
            disabled={disabled}
            error={Boolean(err.mobileNumber)}
          />
        </FormField>

        <FormField label="Email" required error={err.email?.message}>
          <Input
            {...register('email' as Path<T>)}
            type="email"
            placeholder="Enter business email"
            disabled={disabled}
            error={Boolean(err.email)}
          />
        </FormField>

        <FormField label="PIN Code" required error={err.pinCode?.message}>
          <Input
            {...register('pinCode' as Path<T>)}
            placeholder="6-digit PIN code"
            maxLength={6}
            inputMode="numeric"
            disabled={disabled}
            error={Boolean(err.pinCode)}
          />
        </FormField>

        <LgdStateDistrictFields
          control={control}
          setValue={setValue}
          stateCodeName={'stateCode' as Path<T>}
          stateNameField={'state' as Path<T>}
          districtCodeName={'districtCode' as Path<T>}
          districtNameField={'district' as Path<T>}
          stateId="partner-state"
          districtId="partner-district"
          disabled={disabled}
          stateError={err.stateCode?.message}
          districtError={err.districtCode?.message}
        />
      </div>

      <FormField label="Address" required error={err.address?.message}>
        <Textarea
          {...register('address' as Path<T>)}
          rows={2}
          placeholder="Enter full postal address"
          disabled={disabled}
          error={Boolean(err.address)}
        />
      </FormField>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {roleSpecificBottomFields}

        <FormField label="Status" required error={err.status?.message}>
          <Select
            {...register('status' as Path<T>)}
            disabled={disabled}
            error={Boolean(err.status)}
          >
            {PARTNER_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
    </div>
  );
}
