import React from 'react';
import { Building2 } from 'lucide-react';
import { Badge } from '../../../../shared/components';
import { WizardHeaderBar } from '../../../../shared/components/wizard';
import { ValidationModeToggle } from '../../../../shared/components/ValidationModeToggle';
import { VALIDATION_TOGGLE_ENABLED } from '../../../../shared/config/env';

export interface FarmerWizardHeaderProps {
  onBack: () => void;
  entityName: string;
  onSaveAndExit?: () => void;
  isSavingAndExit?: boolean;
  status?: string;
  isApproved?: boolean;
  isEditMode: boolean;
  farmerName?: string;
  memberCode?: string | null;
}

export const FarmerWizardHeader: React.FC<FarmerWizardHeaderProps> = ({
  onBack,
  entityName,
  onSaveAndExit,
  isSavingAndExit,
  status,
  isApproved,
  isEditMode,
  farmerName,
  memberCode,
}) => {
  const displayTitle = isEditMode
    ? `${farmerName ?? 'Farmer Profile'}${memberCode ? ` (${memberCode})` : ''}`
    : 'New Farmer Registration';

  return (
    <>
      <WizardHeaderBar
        variant="action-card"
        backLabel="Back to Farmers"
        onBack={onBack}
        entityName={entityName}
        entityIcon={<Building2 className="w-4 h-4 text-[#0F4C36]" />}
        onSaveAndExit={onSaveAndExit}
        isSavingAndExit={isSavingAndExit}
        saveAndExitLabel="Save & Exit"
        rightSlot={
          <div className="flex items-center gap-3">
            {VALIDATION_TOGGLE_ENABLED && <ValidationModeToggle />}
            {status && (
              <Badge variant={isApproved ? 'success' : 'warning'} size="sm">
                {status}
              </Badge>
            )}
          </div>
        }
      />

      <WizardHeaderBar
        eyebrow="FARMER REGISTRATION"
        title={displayTitle}
        subtitle="Three-step member onboarding with person identity linking, encrypted Aadhaar, baseline survey, secure bank ownership, review and official acknowledgement."
      />
    </>
  );
};
