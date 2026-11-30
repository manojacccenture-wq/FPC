import type { FC } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { WizardValidationError, WizardValidationTarget } from '../../../../shared/forms/wizard/types';
import type { FarmerStepOneFormValues } from '../../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../../farmer-surveys/schemas/surveyForm.schema';
import type { IdentityLookupMatch } from '../../../../shared/components/identity';
import { FarmerProfileStepForm, type FarmerProfileSectionFocus } from './FarmerProfileStepForm';
import { FarmerBaselineStepForm } from './FarmerBaselineStepForm';
import { FarmerReviewStep, type FarmerDocumentMeta } from '../FarmerReviewStep';

export interface FarmerRegistrationFormProps {
  currentStep: number;
  onStepChange: (step: number, section?: 'identity' | 'bank') => void;
  // Step 1 props
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  isEditMode: boolean;
  farmerId?: string | null;
  personId?: string | null;
  maskedAadhaarDisplay?: string;
  canRevealPii: boolean;
  onRevealAadhaar?: () => Promise<string>;
  lookupStatus: 'idle' | 'searching' | 'no_match' | 'matched' | 'linked' | 'error';
  lookupMatches: IdentityLookupMatch[];
  linkedPerson: IdentityLookupMatch | null;
  onSelectCandidate: (candidate: IdentityLookupMatch) => void;
  onUnlinkCandidate: () => void;
  onConfirmDistinct: () => void;
  onLookupIdentity: (name: string, mobile: string, aadhaar: string) => void;
  primaryBankAccountId: string | null;
  onSelectBankAccount: (bankAccountId: string | null) => void;
  // Step 2 props
  surveyForm: UseFormReturn<SurveyFormValues>;
  // Step 3 props
  onSubmitFinal: () => void;
  onPrintPreview: () => void;
  isSubmittingFinal: boolean;
  isApproved: boolean;
  amendmentReason: string;
  onAmendmentReasonChange: (reason: string) => void;
  amendmentError?: string;
  documentMeta: FarmerDocumentMeta;
  // Validation props
  errorsByStep?: Record<number, WizardValidationError[]>;
  validationTarget?: WizardValidationTarget | null;
  sectionFocus?: FarmerProfileSectionFocus;
  onSectionFocusHandled?: () => void;
}

export const FarmerRegistrationForm: FC<FarmerRegistrationFormProps> = ({
  currentStep,
  onStepChange,
  stepOneForm,
  isEditMode,
  farmerId,
  personId,
  maskedAadhaarDisplay,
  canRevealPii,
  onRevealAadhaar,
  lookupStatus,
  lookupMatches,
  linkedPerson,
  onSelectCandidate,
  onUnlinkCandidate,
  onConfirmDistinct,
  onLookupIdentity,
  primaryBankAccountId,
  onSelectBankAccount,
  surveyForm,
  onSubmitFinal,
  onPrintPreview,
  isSubmittingFinal,
  isApproved,
  amendmentReason,
  onAmendmentReasonChange,
  amendmentError,
  documentMeta,
  errorsByStep,
  validationTarget,
  sectionFocus,
  onSectionFocusHandled,
}) => {
  const stepOneValues = stepOneForm.getValues();

  switch (currentStep) {
    case 1:
      return (
        <FarmerProfileStepForm
          form={stepOneForm}
          isEditMode={isEditMode}
          farmerId={farmerId}
          personId={personId}
          maskedAadhaarDisplay={maskedAadhaarDisplay}
          canRevealPii={canRevealPii}
          onRevealAadhaar={onRevealAadhaar}
          lookupStatus={lookupStatus}
          lookupMatches={lookupMatches}
          linkedPerson={linkedPerson}
          onSelectCandidate={onSelectCandidate}
          onUnlinkCandidate={onUnlinkCandidate}
          onConfirmDistinct={onConfirmDistinct}
          onLookupIdentity={onLookupIdentity}
          primaryBankAccountId={primaryBankAccountId}
          onSelectBankAccount={onSelectBankAccount}
          stepErrors={errorsByStep?.[1]}
          validationTarget={validationTarget}
          isApproved={isApproved}
          sectionFocus={sectionFocus}
          onSectionFocusHandled={onSectionFocusHandled}
        />
      );

    case 2:
      return (
        <FarmerBaselineStepForm
          form={surveyForm}
          readOnly={isApproved}
          stepErrors={errorsByStep?.[2]}
          validationTarget={validationTarget}
        />
      );

    case 3:
      return (
        <FarmerReviewStep
          identity={{
            fullName: stepOneValues.fullName,
            fatherOrSpouseName: stepOneValues.fatherOrSpouseName,
            mobileNumber: stepOneValues.mobileNumber,
            gender: stepOneValues.gender,
            socialCategory: stepOneValues.socialCategory,
            maskedAadhaar: maskedAadhaarDisplay ?? 'XXXX XXXX ----',
            dateOfBirth: stepOneValues.dateOfBirth,
          }}
          address={{
            state: surveyForm.getValues('state'),
            district: surveyForm.getValues('district'),
            blockName: surveyForm.getValues('blockName'),
            gramPanchayat: surveyForm.getValues('gramPanchayat'),
            unitName: surveyForm.getValues('unitName'),
            village: surveyForm.getValues('village'),
            pinCode: surveyForm.getValues('pinCode'),
          }}
          survey={surveyForm.getValues()}
          personId={personId ?? null}
          primaryBankAccountId={primaryBankAccountId}
          pendingAccounts={stepOneValues.accounts ?? []}
          consentAccepted={stepOneValues.consentAccepted ?? false}
          onEditStep={onStepChange}
          onPrint={onPrintPreview}
          onSubmit={onSubmitFinal}
          isSubmitting={isSubmittingFinal}
          submitLabel={isApproved ? 'Save Audited Amendment' : 'Submit'}
          isApproved={isApproved}
          amendmentReason={amendmentReason}
          onAmendmentReasonChange={onAmendmentReasonChange}
          amendmentError={amendmentError}
          documentMeta={documentMeta}
        />
      );

    default:
      return null;
  }
};

FarmerRegistrationForm.displayName = 'FarmerRegistrationForm';
