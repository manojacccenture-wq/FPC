import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';
import { ShareholderPersonalStepForm } from './ShareholderPersonalStepForm';
import { ShareholderAddressStepForm } from './ShareholderAddressStepForm';
import { ShareholderBankStepForm, type PersonBankAccountOption } from './ShareholderBankStepForm';
import { ShareholderCapitalStepForm } from './ShareholderCapitalStepForm';
import { ShareholderReviewStep } from './ShareholderReviewStep';

interface ShareholderRegistrationFormProps {
  step: number;
  form: UseFormReturn<ShareholderFormValues>;
  existingAccounts?: PersonBankAccountOption[];
  onAccountsFetched?: (accounts: PersonBankAccountOption[]) => void;
  onJumpToStep: (stepNumber: number) => void;
  onSubmit: () => void;
  onSaveDraft?: () => void;
  isSubmitting?: boolean;
  isSavingDraft?: boolean;
  readOnly?: boolean;
  validationErrors?: Array<{ step: number; field: string; message: string }>;
}

export const ShareholderRegistrationForm: React.FC<ShareholderRegistrationFormProps> = ({
  step,
  form,
  existingAccounts,
  onAccountsFetched,
  onJumpToStep,
  onSubmit,
  onSaveDraft,
  isSubmitting,
  isSavingDraft,
  readOnly = false,
  validationErrors,
}) => {
  switch (step) {
    case 1:
      return (
        <ShareholderPersonalStepForm
          form={form}
          readOnly={readOnly}
          onAccountsFetched={onAccountsFetched}
        />
      );
    case 2:
      return (
        <ShareholderAddressStepForm
          form={form}
          readOnly={readOnly}
        />
      );
    case 3:
      return (
        <ShareholderBankStepForm
          form={form}
          existingAccounts={existingAccounts}
          readOnly={readOnly}
        />
      );
    case 4:
      return (
        <ShareholderCapitalStepForm
          form={form}
          readOnly={readOnly}
        />
      );
    case 5:
      return (
        <ShareholderReviewStep
          values={form.getValues()}
          onJumpToStep={onJumpToStep}
          onSubmit={onSubmit}
          onSaveDraft={onSaveDraft}
          isSubmitting={isSubmitting}
          isSavingDraft={isSavingDraft}
          readOnly={readOnly}
          validationErrors={validationErrors}
        />
      );
    default:
      return <div>Invalid step</div>;
  }
};
