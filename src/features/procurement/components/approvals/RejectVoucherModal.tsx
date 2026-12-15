import { Button, FormField, Modal, Textarea } from '../../../../shared/components';

interface RejectVoucherModalProps {
  isOpen: boolean;
  reason: string;
  isRejecting: boolean;
  onClose: () => void;
  onReasonChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function RejectVoucherModal({
  isOpen,
  reason,
  isRejecting,
  onClose,
  onReasonChange,
  onSubmit,
}: RejectVoucherModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reject purchase voucher" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField
          label="Rejection reason"
          required
          helperText="Minimum 5 characters, maximum 500 characters."
        >
          <Textarea
            rows={4}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            maxLength={500}
            placeholder="Explain why this purchase voucher is being rejected..."
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="destructive" disabled={isRejecting}>
            {isRejecting ? 'Rejecting...' : 'Confirm reject'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
