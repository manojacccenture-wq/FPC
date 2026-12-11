import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Input, Textarea } from '../../../../shared/components';
import { WizardSectionCard } from '../../../../shared/components/wizard';
import { LgdStateDistrictFields } from '../../../locations/components/LgdStateDistrictFields';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';

interface ShareholderAddressStepFormProps {
  form: UseFormReturn<ShareholderFormValues>;
  readOnly?: boolean;
}

export const ShareholderAddressStepForm: React.FC<ShareholderAddressStepFormProps> = ({
  form,
  readOnly = false,
}) => {
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = form;

  return (
    <div className="space-y-6">
      <WizardSectionCard
        title="Address & Geography"
        subtitle="Operational village, panchayat, block, and district within the FPC's geographical jurisdiction."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <LgdStateDistrictFields
            control={control}
            setValue={setValue}
            stateId="sh-state"
            districtId="sh-district"
            stateCodeName="stateCode"
            stateNameField="state"
            districtCodeName="districtCode"
            districtNameField="district"
            disabled={readOnly}
            stateError={errors.state?.message || errors.stateCode?.message}
            districtError={errors.district?.message || errors.districtCode?.message}
          />

          <Input
            label="Block / Taluka"
            placeholder="e.g. Baripada"
            disabled={readOnly}
            error={errors.blockName?.message}
            {...register('blockName')}
          />

          <Input
            label="Gram Panchayat"
            placeholder="e.g. Sankhabhanga"
            disabled={readOnly}
            error={errors.gramPanchayat?.message}
            {...register('gramPanchayat')}
          />

          <Input
            label="Village *"
            placeholder="e.g. Badampahar"
            disabled={readOnly}
            error={errors.village?.message}
            {...register('village')}
          />

          <Input
            label="PIN Code *"
            maxLength={6}
            placeholder="6-digit PIN code"
            disabled={readOnly}
            error={errors.pinCode?.message}
            {...register('pinCode')}
          />
        </div>

        <div className="mt-4">
          <Textarea
            label="Complete Postal Address"
            rows={3}
            placeholder="Door / House No., Street, Landmark (optional)"
            disabled={readOnly}
            error={errors.postalAddress?.message}
            {...register('postalAddress')}
          />
        </div>
      </WizardSectionCard>
    </div>
  );
};
