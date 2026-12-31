import React from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { IndianRupee, ShieldCheck, Banknote } from 'lucide-react';
import { Input, Select, Checkbox, Alert } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { WizardSectionCard } from '../../../../shared/components/wizard';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';
import { PAYMENT_MODE_OPTIONS } from '../../constants/shareholderOptions';

interface ShareholderCapitalStepFormProps {
  form: UseFormReturn<ShareholderFormValues>;
  readOnly?: boolean;
}

export const ShareholderCapitalStepForm: React.FC<ShareholderCapitalStepFormProps> = ({
  form,
  readOnly = false,
}) => {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = form;

  const sharesCount = watch('sharesCount') || 0;
  const faceValuePerShare = watch('faceValuePerShare') || 100;
  const paymentMode = watch('paymentMode') || 'UPI';

  const totalShareCapital = Math.max(0, sharesCount) * faceValuePerShare;

  return (
    <div className="space-y-6">
      <WizardSectionCard
        title="Share Capital & Subscription"
        subtitle="Equity share capital allotment according to the FPC bylaws and Company Law policies."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Number of Shares (1 – 500) *"
            type="number"
            min={1}
            max={500}
            disabled={readOnly}
            error={errors.sharesCount?.message}
            {...register('sharesCount', { valueAsNumber: true })}
            helperText="Minimum 1, maximum 500 shares"
          />

          <div className="space-y-1">
            <label className="block text-sm font-medium text-primary">
              Face Value per Share (₹)
            </label>
            <div className="flex items-center gap-2 p-2.5 bg-neutral-100 border border-neutral-300 rounded-md text-sm font-semibold text-neutral-700">
              <IndianRupee className="w-4 h-4 text-neutral-500" />
              <span>₹{faceValuePerShare} (Fixed statutory face value)</span>
            </div>
            <p className="text-xs text-secondary">Set by FPC constitution bylaws</p>
          </div>

          {/* Dynamic Capital Summary Card */}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-primary">
              Total Share Capital
            </label>
            <div className="flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-300 rounded-md text-emerald-900 font-bold text-lg">
              <IndianRupee className="w-5 h-5 text-emerald-600" />
              <span>{formatIndianCurrency(totalShareCapital, { stripZeroDecimals: true })}</span>
            </div>
            <p className="text-xs text-emerald-700 font-medium">
              {sharesCount} share{sharesCount === 1 ? '' : 's'} × ₹{faceValuePerShare}
            </p>
          </div>
        </div>
      </WizardSectionCard>

      <WizardSectionCard
        title="Payment Mode & Collection"
        subtitle="Record the equity subscription payment via UPI / digital transfer or physical cash collection."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Controller
            name="paymentMode"
            control={control}
            render={({ field }) => (
              <Select
                label="Payment Mode *"
                options={PAYMENT_MODE_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                disabled={readOnly}
                error={errors.paymentMode?.message}
              />
            )}
          />

          {paymentMode === 'UPI' ? (
            <Input
              label="UPI Transaction Reference / UTR *"
              placeholder="e.g. 402812345678"
              disabled={readOnly}
              error={errors.upiTransactionRef?.message}
              {...register('upiTransactionRef')}
              helperText="12-digit UTR reference from PhonePe, Google Pay, Paytm, or BHIM"
            />
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-amber-900 text-sm flex items-start gap-3">
              <Banknote className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Physical Cash Receipt Workflow</p>
                <p className="text-xs text-amber-800 mt-1">
                  Upon final submission, an official receipt sequence will be generated. You will be
                  prompted to confirm physical receipt of cash before shareholder activation.
                </p>
              </div>
            </div>
          )}
        </div>
      </WizardSectionCard>

      {/* Statutory Consent Card */}
      <WizardSectionCard
        title="Statutory Declaration & Consent"
        subtitle="Declaration required under the Companies Act 2013 and Producer Company Rules."
      >
        <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg space-y-3">
          <div className="flex items-start gap-3">
            <Controller
              name="consentAccepted"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="shareholder-consent-checkbox"
                  checked={Boolean(field.value)}
                  onChange={(e) => field.onChange(e.target.checked)}
                  disabled={readOnly}
                />
              )}
            />
            <label
              htmlFor="shareholder-consent-checkbox"
              className="text-sm text-primary leading-relaxed cursor-pointer select-none"
            >
              I confirm that the applicant has applied for equity shareholding in this FPC,
              consents to share allotment, nominee designation, encrypted identity storage, and
              agrees to abide by the Memorandum and Articles of Association of the Producer Company.
            </label>
          </div>

          {errors.consentAccepted && (
            <Alert tone="danger">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{errors.consentAccepted.message}</span>
              </div>
            </Alert>
          )}
        </div>
      </WizardSectionCard>
    </div>
  );
};
