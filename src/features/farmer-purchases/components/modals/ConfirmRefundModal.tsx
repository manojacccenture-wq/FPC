import { useState } from 'react';
import { Alert, Button, Input, Modal, Textarea } from '../../../../shared/components';
import { confirmFarmerRefundSchema } from '../../schemas/farmerPurchase.schema';
import type {
  ConfirmFarmerRefundRequest,
  FarmerPurchaseReversalSummaryDto,
} from '../../types/farmerPurchase.types';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatFarmerSalePaymentMethod } from '../../utils/farmerPurchase.utils';

export interface ConfirmRefundModalProps {
  isOpen: boolean;
  reversal: FarmerPurchaseReversalSummaryDto;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (payload: ConfirmFarmerRefundRequest) => Promise<void> | void;
}

export function ConfirmRefundModal({
  isOpen,
  reversal,
  isLoading = false,
  onClose,
  onSubmit,
}: ConfirmRefundModalProps) {
  const [form, setForm] = useState({
    refundReference: '',
    refundedAtUtc: '',
    refundRemarks: '',
    error: null as string | null,
  });

  const handleSubmit = async () => {
    const payload: ConfirmFarmerRefundRequest = {
      refundReference: form.refundReference.trim(),
      refundedAtUtc: form.refundedAtUtc ? new Date(form.refundedAtUtc).toISOString() : null,
      refundRemarks: form.refundRemarks.trim() || null,
    };
    const parsed = confirmFarmerRefundSchema.safeParse(payload);
    if (!parsed.success) {
      setForm((prev) => ({
        ...prev,
        error: parsed.error.issues[0]?.message ?? 'Enter a refund reference.',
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
      title={`Confirm Refund — ${reversal.reversalNumber}`}
      description={`Refund amount ${formatIndianCurrency(reversal.refundAmount, {
        stripZeroDecimals: true,
      })} via ${formatFarmerSalePaymentMethod(reversal.refundMethod)}.`}
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} isLoading={isLoading}>
            Confirm Refund Paid
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          label="Refund reference"
          required
          size="sm"
          maxLength={120}
          value={form.refundReference}
          onChange={(event) => setForm((prev) => ({ ...prev, refundReference: event.target.value }))}
          placeholder="Payout / UTR / receipt reference"
        />
        <Input
          label="Refund date"
          type="date"
          size="sm"
          value={form.refundedAtUtc}
          onChange={(event) => setForm((prev) => ({ ...prev, refundedAtUtc: event.target.value }))}
          helperText="Leave blank to use the current server timestamp."
        />
        <Textarea
          label="Refund remarks"
          maxLength={500}
          value={form.refundRemarks}
          onChange={(event) => setForm((prev) => ({ ...prev, refundRemarks: event.target.value }))}
        />
        {form.error && <Alert tone="danger" variant="bordered">{form.error}</Alert>}
      </div>
    </Modal>
  );
}
