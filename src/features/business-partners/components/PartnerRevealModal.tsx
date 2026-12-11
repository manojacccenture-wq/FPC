import React, { useState } from 'react';
import { Alert, Button, FormField, Input, Modal } from '../../../shared/components';

interface PartnerRevealModalProps {
  isOpen: boolean;
  title: string;
  fieldLabel: string;
  onClose: () => void;
  onReveal: (reason: string) => Promise<string>;
}

export const PartnerRevealModal: React.FC<PartnerRevealModalProps> = ({
  isOpen,
  title,
  fieldLabel,
  onClose,
  onReveal,
}) => {
  const [reason, setReason] = useState('');
  const [revealedValue, setRevealedValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleClose = () => {
    setReason('');
    setRevealedValue(null);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a brief audit reason (at least 3 characters).');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const val = await onReveal(reason.trim());
      setRevealedValue(val);
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setError(
        apiErr?.data?.detail || apiErr?.data?.message || 'Unable to reveal protected data.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} size="sm">
      <div className="space-y-4">
        {error && (
          <Alert tone="danger" title="Access Denied">
            {error}
          </Alert>
        )}

        {revealedValue ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4">
              <p className="text-xs text-emerald-700 font-medium">{fieldLabel}</p>
              <p className="mt-1 text-lg font-mono font-bold text-emerald-950 tracking-wide">
                {revealedValue}
              </p>
              <p className="mt-2 text-[11px] text-emerald-700">
                This reveal has been recorded in the security audit trail.
              </p>
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="primary" onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              label="Audit Reason"
              required
              helperText="All sensitive data reveals are logged and rate-limited."
            >
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Payment settlement verification"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isLoading}>
                Reveal {fieldLabel}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
