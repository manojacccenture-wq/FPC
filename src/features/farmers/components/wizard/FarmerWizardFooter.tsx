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
}

export const FarmerWizardFooter: React.FC<FarmerWizardFooterProps> = ({
  currentStep,
  onBack,
  onNext,
  isNextLoading,
  isBackDisabled,
  isApproved,
}) => {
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

      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={onNext}
        isLoading={isNextLoading}
        className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
      >
        {currentStep < FARMER_REVIEW_STEP
          ? 'Save and Continue →'
          : isApproved
            ? 'Save Audited Amendment'
            : 'Submit Registration'}
      </Button>
    </div>
  );
};
