import React from 'react';
import { ArrowLeft, Building2, Save } from 'lucide-react';
import { Button } from '../../../../../shared/components';
import { ValidationModeToggle } from '../../../../../shared/components/ValidationModeToggle';

export interface SelfRegistrationHeaderBarProps {
  fpcTitle: string;
  isSavingDraft: boolean;
  showValidationToggle?: boolean;
  onBackToDashboard: () => void;
  onSaveAndReturn: () => void;
}

/**
 * Top action bar for FPC self-registration with dashboard navigation, enterprise title,
 * optional validation-mode toggle, and Save & Exit control.
 */
export const SelfRegistrationHeaderBar: React.FC<SelfRegistrationHeaderBarProps> = ({
  fpcTitle,
  isSavingDraft,
  showValidationToggle = false,
  onBackToDashboard,
  onSaveAndReturn,
}) => (
  <div
    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#E1E8E6] shadow-sm"
    data-tour="fpc-registration-header"
  >
    <div className="flex items-center gap-3">
      <Button
        variant="ghost"
        size="sm"
        onClick={onBackToDashboard}
        className="text-[#5b6b63] hover:text-[#0E1B16]"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Back to Dashboard
      </Button>
      <div className="h-4 w-px bg-[#E1E8E6]" />
      <div className="flex items-center gap-2 text-sm font-semibold text-[#0E1B16]">
        <Building2 className="w-4 h-4 text-[#0F4C36]" />
        <span>{fpcTitle}</span>
      </div>
    </div>

    <div className="flex items-center gap-3">
      {showValidationToggle && <ValidationModeToggle />}
      <Button
        variant="outline"
        size="sm"
        onClick={onSaveAndReturn}
        disabled={isSavingDraft}
        data-tour="fpc-save-exit"
        className="flex items-center gap-1.5"
      >
        <Save className="w-4 h-4" />
        <span>{isSavingDraft ? 'Saving Draft...' : 'Save & Exit'}</span>
      </Button>
    </div>
  </div>
);
