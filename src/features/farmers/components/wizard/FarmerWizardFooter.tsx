import React from 'react';
import { Button } from '../../../../shared/components';
import { FARMER_REVIEW_STEP } from '../../constants/farmerWizardSteps';

export interface FarmerWizardFooterProps {
  currentStep: number;
  onBack: () => void;
  onNext: () => void;
  isNextLoading: boolean;
  isBackDisabled?: boolean;
  isApproved?: boolean;
  /** Step 3 only: persists the draft without submitting (submission lives in the Review card). */
  onSaveDraft?: () => void;
  isSaveDraftLoading?: boolean;
}

export const FarmerWizardFooter: React.FC<FarmerWizardFooterProps> = ({
  currentStep,
  onBack,
  onNext,
  isNextLoading,
  isBackDisabled,
  isApproved,
  onSaveDraft,
  isSaveDraftLoading = false,
}) => {
  const isReviewStep = currentStep >= FARMER_REVIEW_STEP;

  return (
    <div className="flex items-center justify-between gap-3 pt-4 border-t border-neutral-100">
      {currentStep > 1 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          disabled={isBackDisabled}
          className="rounded-full px-6 py-2.5 text-xs font-semibold"
        >
          ← Back
        </Button>
      ) : (
        <div />
      )}

      {isReviewStep ? (
        // Step 3 keeps exactly one submission action: the Submit button inside the
        // Review & Submit card. The footer only offers a non-submitting draft save.
        isApproved || !onSaveDraft ? (
          <div />
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSaveDraft}
            isLoading={isSaveDraftLoading}
            disabled={isNextLoading}
            className="rounded-full px-7 py-2.5 text-xs font-semibold"
          >
            Save as Draft
          </Button>
        )
      ) : (
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onNext}
          isLoading={isNextLoading}
          className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
        >
          Save and Continue →
        </Button>
      )}
    </div>
  );
};
