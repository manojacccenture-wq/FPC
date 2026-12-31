import React from 'react';
import {
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { Input } from '../../../../shared/components/Input';
import { financialInformationGuidance } from '../../constants/fieldGuidance';
import type { FinancialInformationFormValues } from '../../schemas/financialInformation.schema';
import { calculateEquityShares } from '../../utils/financialFormUtils';

export interface CapitalEquitySectionProps {
  control: Control<FinancialInformationFormValues>;
  register: UseFormRegister<FinancialInformationFormValues>;
  errors: FieldErrors<FinancialInformationFormValues>;
  isReadOnly?: boolean;
}

/**
 * Capital, Shareholding, and Equity Shares Allotted fields with live computed Total Equity Shares card.
 */
export const CapitalEquitySection: React.FC<CapitalEquitySectionProps> = ({
  control,
  register,
  errors,
  isReadOnly = false,
}) => {
  const watchedPaidUp = useWatch({ control, name: 'paidUpCapital' }) || '';
  const watchedFaceValue = useWatch({ control, name: 'faceValuePerShare' }) || '';
  const calculatedShares = calculateEquityShares(watchedPaidUp, watchedFaceValue);

  return (
    <>
      {/* Financial Information Inputs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        {/* Row 1: Authorized capital & Paid-up capital */}
        <Input
          id="fpc-auth-capital"
          guidance={financialInformationGuidance.authorizedCapital}
          label="Authorized capital *"
          required
          disabled={isReadOnly}
          placeholder="₹10,00,000"
          error={errors.authorizedCapital?.message}
          {...register('authorizedCapital')}
        />
        <Input
          id="fpc-paid-capital"
          guidance={financialInformationGuidance.paidUpCapital}
          label="Paid-up capital *"
          required
          disabled={isReadOnly}
          placeholder="₹6,00,000"
          error={errors.paidUpCapital?.message}
          {...register('paidUpCapital')}
        />

        {/* Row 2: Face value per share & Shareholders */}
        <Input
          id="fpc-face-value"
          guidance={financialInformationGuidance.faceValuePerShare}
          label="Face value per share *"
          required
          disabled={isReadOnly}
          placeholder="₹100"
          error={errors.faceValuePerShare?.message}
          {...register('faceValuePerShare')}
        />
        <Input
          id="fpc-shareholders-count"
          guidance={financialInformationGuidance.shareholders}
          label="Shareholders *"
          required
          disabled={isReadOnly}
          placeholder="10"
          error={errors.shareholders?.message}
          {...register('shareholders')}
        />

        {/* Row 3: Total number of equity shares allotted (full-width) */}
        <div className="col-span-1 md:col-span-2">
          <Input
            id="fpc-total-equity-shares-allotted"
            guidance={financialInformationGuidance.totalEquitySharesAllotted}
            label="Total Number of Equity Shares Allotted"
            required
            disabled={isReadOnly}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Enter total number of equity shares"
            helperText="Enter the total number of equity shares allotted to shareholders."
            error={errors.totalEquitySharesAllotted?.message}
            {...register('totalEquitySharesAllotted')}
          />
        </div>
      </div>

      {/* Dynamic Total Equity Shares Card */}
      <div className="rounded-2xl border border-neutral-200/80 p-5 sm:p-6 bg-white space-y-1 shadow-2xs">
        <p className="text-xs text-secondary font-medium">Total Equity Shares</p>
        <div className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
          {calculatedShares.toLocaleString()}{' '}
          <span className="text-sm sm:text-base font-semibold text-secondary">
            (Paid-up Capital ÷ Face Value)
          </span>
        </div>
      </div>
    </>
  );
};
