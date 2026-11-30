import React from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';

export interface WizardStepFooterProps {
  helperText?: string;
  statusSlot?: React.ReactNode;
  onCancel?: () => void;
  cancelLabel?: string;
  onSaveDraft?: () => void;
  saveDraftLabel?: string;
  isSavingDraft?: boolean;
  onBack?: () => void;
  backLabel?: string;
  canGoBack?: boolean;
  onNext?: () => void;
  nextLabel?: string;
  isNextLoading?: boolean;
  nextDisabled?: boolean;
  readOnly?: boolean;
  className?: string;
}

/**
 * Consistent wizard step footer supporting draft persistence, back navigation,
 * and next/submit actions with disabled/loading guards.
 */
export const WizardStepFooter: React.FC<WizardStepFooterProps> = ({
  helperText,
  statusSlot,
  onCancel,
  cancelLabel = 'Cancel',
  onSaveDraft,
  saveDraftLabel = 'Save as Draft',
  isSavingDraft = false,
  onBack,
  backLabel = 'Back',
  canGoBack = true,
  onNext,
  nextLabel = 'Continue',
  isNextLoading = false,
  nextDisabled = false,
  readOnly = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl border border-neutral-200/80 bg-white px-5 py-4 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-4',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        {!readOnly && onSaveDraft && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onSaveDraft}
            isLoading={isSavingDraft}
            leadingIcon={<Save className="w-3.5 h-3.5" />}
          >
            {saveDraftLabel}
          </Button>
        )}
        {statusSlot}
        {helperText && <p className="text-xs text-secondary">{helperText}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={isSavingDraft || isNextLoading}
          >
            {cancelLabel}
          </Button>
        )}

        {onBack && canGoBack && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBack}
            disabled={isSavingDraft || isNextLoading}
            leadingIcon={<ArrowLeft className="w-3.5 h-3.5" />}
          >
            {backLabel}
          </Button>
        )}

        {!readOnly && onNext && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onNext}
            isLoading={isNextLoading}
            disabled={nextDisabled || isSavingDraft}
            trailingIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            {nextLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
