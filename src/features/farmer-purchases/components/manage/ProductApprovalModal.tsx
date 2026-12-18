import { useState } from 'react';
import { Alert, Button, Modal, SegmentedChoice, Textarea } from '../../../../shared/components';
import { productApprovalSchema } from '../../schemas/farmerPurchase.schema';
import type {
  InputProductApprovalItemDto,
  UpdateInputProductApprovalRequest,
} from '../../types/farmerPurchase.types';

export interface ProductApprovalModalProps {
  isOpen: boolean;
  item: InputProductApprovalItemDto;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (payload: UpdateInputProductApprovalRequest) => Promise<void> | void;
}

export function ProductApprovalModal({
  isOpen,
  item,
  isLoading = false,
  onClose,
  onSubmit,
}: ProductApprovalModalProps) {
  const [form, setForm] = useState<{
    toStatus: 'Approved' | 'Rejected' | 'Revoked';
    reason: string;
    error: string | null;
  }>({ toStatus: 'Approved', reason: '', error: null });

  const handleSubmit = async () => {
    const payload: UpdateInputProductApprovalRequest = {
      toStatus: form.toStatus,
      reason: form.reason.trim() || null,
    };
    const parsed = productApprovalSchema.safeParse(payload);
    if (!parsed.success) {
      setForm((prev) => ({
        ...prev,
        error: parsed.error.issues[0]?.message ?? 'Check the approval details.',
      }));
      return;
    }
    setForm((prev) => ({ ...prev, error: null }));
    await onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Farmer Visibility Approval — ${item.name}`}
      description={`Current status: ${item.farmerApprovalStatus}. Supplier-linked products are visible unless rejected or revoked. Unlinked products also require eligible store stock above zero.`}
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} isLoading={isLoading}>
            Update Approval
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <SegmentedChoice
          options={[
            { value: 'Approved', label: 'Approve' },
            { value: 'Rejected', label: 'Reject' },
            { value: 'Revoked', label: 'Revoke' },
          ]}
          value={form.toStatus}
          onChange={(value) => setForm((prev) => ({ ...prev, toStatus: value, error: null }))}
          ariaLabel="Approval status"
        />
        <Textarea
          label="Reason"
          required={form.toStatus === 'Rejected' || form.toStatus === 'Revoked'}
          maxLength={500}
          value={form.reason}
          onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
          placeholder="Mandatory for Reject or Revoke; optional for Approve."
        />
        {form.error && <Alert tone="danger" variant="bordered">{form.error}</Alert>}
      </div>
    </Modal>
  );
}
