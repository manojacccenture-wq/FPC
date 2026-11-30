import React, { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { FormField } from './FormField';
import { Textarea } from './Textarea';
import { Checkbox } from './Checkbox';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called on confirm; receives trimmed remarks when `remarksLabel` is configured. */
  onConfirm: (remarks?: string) => void | Promise<void>;
  title: string;
  description?: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'destructive';
  isLoading?: boolean;
  /** Enables a remarks/reason textarea inside the modal (e.g. Option A delete reason or Cash verification notes). */
  remarksLabel?: string;
  remarksPlaceholder?: string;
  remarksRequired?: boolean;
  remarksMinLength?: number;
  initialRemarks?: string;
  /** Enables an explicit checkbox acknowledgement before confirming (e.g. physical cash receipt). */
  confirmCheckboxLabel?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Standardized confirmation dialog supporting destructive actions (with mandatory reason),
 * explicit acknowledgement checkboxes (e.g. physical cash receipt verification), and async states.
 */
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  isLoading = false,
  remarksLabel,
  remarksPlaceholder,
  remarksRequired = false,
  remarksMinLength = 0,
  initialRemarks = '',
  confirmCheckboxLabel,
  size = 'md',
}) => {
  const [remarks, setRemarks] = useState(initialRemarks);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleClose = () => {
    if (isLoading) return;
    setRemarks(initialRemarks);
    setIsAcknowledged(false);
    setValidationError(null);
    onClose();
  };

  const handleConfirmClick = async () => {
    if (confirmCheckboxLabel && !isAcknowledged) {
      setValidationError('Please confirm the acknowledgement checkbox before proceeding.');
      return;
    }

    const trimmedRemarks = remarks.trim();
    if (remarksLabel && remarksRequired && !trimmedRemarks) {
      setValidationError(`${remarksLabel} is required.`);
      return;
    }

    if (remarksLabel && remarksMinLength > 0 && trimmedRemarks.length > 0 && trimmedRemarks.length < remarksMinLength) {
      setValidationError(`${remarksLabel} must be at least ${remarksMinLength} characters.`);
      return;
    }

    if (remarksLabel && remarksRequired && remarksMinLength > 0 && trimmedRemarks.length < remarksMinLength) {
      setValidationError(`${remarksLabel} must be at least ${remarksMinLength} characters.`);
      return;
    }

    setValidationError(null);
    await onConfirm(remarksLabel ? trimmedRemarks : undefined);
  };

  const isConfirmDisabled =
    isLoading || (Boolean(confirmCheckboxLabel) && !isAcknowledged);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      description={description}
      size={size}
      closeOnBackdropClick={!isLoading}
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant === 'destructive' ? 'destructive' : 'primary'}
            size="sm"
            onClick={handleConfirmClick}
            isLoading={isLoading}
            disabled={isConfirmDisabled}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {children}

        {confirmCheckboxLabel && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
            <Checkbox
              id="confirmation-modal-acknowledge"
              label={confirmCheckboxLabel}
              checked={isAcknowledged}
              onChange={(e) => {
                setIsAcknowledged(e.target.checked);
                if (e.target.checked) setValidationError(null);
              }}
              disabled={isLoading}
            />
          </div>
        )}

        {remarksLabel && (
          <FormField
            id="confirmation-modal-remarks"
            label={remarksLabel}
            required={remarksRequired}
            error={validationError ?? undefined}
          >
            <Textarea
              id="confirmation-modal-remarks"
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder={remarksPlaceholder}
              rows={3}
              disabled={isLoading}
            />
          </FormField>
        )}

        {!remarksLabel && validationError && (
          <p role="alert" className="text-xs font-medium text-danger">
            {validationError}
          </p>
        )}
      </div>
    </Modal>
  );
};
