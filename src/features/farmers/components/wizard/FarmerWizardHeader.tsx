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
}) => {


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

    </>
  );
};
