import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Modal,
  SegmentedChoice,
  Table,
  Textarea,
} from '../../../../shared/components';
import { cancelFarmerPurchaseSchema } from '../../schemas/farmerPurchase.schema';
import type {
  CancelFarmerPurchaseLineRequest,
  CancelFarmerPurchaseRequest,
  FarmerPurchaseDetailDto,
  FarmerReversalType,
} from '../../types/farmerPurchase.types';
import { formatUnitQuantity } from '../../utils/farmerPurchase.utils';

interface LineInspectionState {
  selected: boolean;
  returnQty: string;
  saleableQty: string;
  damagedQty: string;
  notes: string;
}

export interface CancelFarmerPurchaseModalProps {
  isOpen: boolean;
  purchase: FarmerPurchaseDetailDto;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (payload: CancelFarmerPurchaseRequest) => Promise<void> | void;
}

export function CancelFarmerPurchaseModal({
  isOpen,
  purchase,
  isLoading = false,
  onClose,
  onSubmit,
}: CancelFarmerPurchaseModalProps) {
  const remainingLines = purchase.lines.filter((line) => line.quantity - line.returnedQuantity > 0);
  const [form, setForm] = useState<{
    reversalType: FarmerReversalType;
    reason: string;
    writeOffReason: string;
    confirmImmediateRefund: boolean;
    refundReference: string;
    refundRemarks: string;
    inspections: Record<string, LineInspectionState>;
    submitError: string | null;
  }>(() => ({
    reversalType: 'Full',
    reason: '',
    writeOffReason: '',
    confirmImmediateRefund: false,
    refundReference: '',
    refundRemarks: '',
    inspections: Object.fromEntries(
      remainingLines.map((line) => {
        const remaining = line.quantity - line.returnedQuantity;
        return [
          line.id,
          {
            selected: true,
            returnQty: String(remaining),
            saleableQty: String(remaining),
            damagedQty: '0',
            notes: '',
          },
        ];
      })
    ),
    submitError: null,
  }));

  const isCashOrUpi = purchase.paymentMethod === 'Cash' || purchase.paymentMethod === 'Upi';
  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const expiredBatches = remainingLines.flatMap((line) =>
    line.batchAllocations
      .filter((a) => a.remainingReturnableQuantity > 0 && a.expiryDate && a.expiryDate < todayIso)
      .map((a) => ({ productName: line.productName, batchNumber: a.batchNumber, expiryDate: a.expiryDate! }))
  );
  const hasExpiredBatch = expiredBatches.length > 0;

  const updateInspection = (lineId: string, patch: Partial<LineInspectionState>) =>
    setForm((prev) => ({
      ...prev,
      inspections: {
        ...prev.inspections,
        [lineId]: { ...prev.inspections[lineId], ...patch },
      },
    }));

  const handleModeChange = (next: FarmerReversalType) =>
    setForm((prev) => {
      const inspections = { ...prev.inspections };
      remainingLines.forEach((line) => {
        const remaining = line.quantity - line.returnedQuantity;
        inspections[line.id] = {
          ...inspections[line.id],
          selected: next === 'Full' ? true : inspections[line.id]?.selected ?? false,
          returnQty: String(remaining),
        };
      });
      return { ...prev, reversalType: next, inspections, submitError: null };
    });

  const handleSubmit = async () => {
    const linesToSubmit: CancelFarmerPurchaseLineRequest[] = [];
    for (const line of remainingLines) {
      const remaining = line.quantity - line.returnedQuantity;
      const inspection = form.inspections[line.id];
      if (!inspection) continue;
      if (form.reversalType === 'Partial' && !inspection.selected) continue;
      const returnQty = form.reversalType === 'Full' ? remaining : Number(inspection.returnQty);
      const saleableQty = Number(inspection.saleableQty);
      const damagedQty = Number(inspection.damagedQty);
      if (!Number.isFinite(returnQty) || returnQty <= 0 || returnQty > remaining + 1e-9) {
        setForm((prev) => ({
          ...prev,
          submitError: `Return quantity for ${line.productName} must be greater than zero and at most ${remaining}.`,
        }));
        return;
      }
      if (
        !Number.isFinite(saleableQty) ||
        !Number.isFinite(damagedQty) ||
        saleableQty < 0 ||
        damagedQty < 0 ||
        Math.abs(saleableQty + damagedQty - returnQty) > 0.0001
      ) {
        setForm((prev) => ({
          ...prev,
          submitError: `Saleable and damaged quantity for ${line.productName} must add up to the return quantity.`,
        }));
        return;
      }
      linesToSubmit.push({
        lineId: line.id,
        returnQty,
        saleableQty,
        damagedQty,
        condition: damagedQty > 0 ? 'DamagedOrUnsaleable' : 'Saleable',
        notes: inspection.notes.trim() || null,
      });
    }

    const payload: CancelFarmerPurchaseRequest = {
      reversalType: form.reversalType,
      reason: form.reason.trim(),
      lines: linesToSubmit,
      confirmImmediateRefund: isCashOrUpi ? form.confirmImmediateRefund : false,
      refundReference: isCashOrUpi && form.confirmImmediateRefund ? form.refundReference.trim() : null,
      refundRemarks: isCashOrUpi ? form.refundRemarks.trim() || null : null,
      writeOffReason: hasExpiredBatch ? form.writeOffReason.trim() || null : null,
    };

    if (hasExpiredBatch && (!payload.writeOffReason || payload.writeOffReason.length < 3)) {
      setForm((prev) => ({
        ...prev,
        submitError: 'A mandatory write-off reason (3–500 characters) is required because one or more allocated batches have expired.',
      }));
      return;
    }

    const parsed = cancelFarmerPurchaseSchema.safeParse(payload);
    if (!parsed.success) {
      setForm((prev) => ({
        ...prev,
        submitError: parsed.error.issues[0]?.message ?? 'Check the cancellation details.',
      }));
      return;
    }
    if (linesToSubmit.length === 0) {
      setForm((prev) => ({ ...prev, submitError: 'Select at least one line to return.' }));
      return;
    }
    if (isCashOrUpi && form.confirmImmediateRefund && !payload.refundReference) {
      setForm((prev) => ({
        ...prev,
        submitError: 'Refund reference is required to confirm an immediate refund.',
      }));
      return;
    }

    setForm((prev) => ({ ...prev, submitError: null }));
    await onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel / Return — ${purchase.transactionNumber}`}
      description="Full or partial cancellation is allowed only within 24 hours of issue and requires FPC Admin access."
      size="2xl"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} isLoading={isLoading}>
            Confirm Reversal
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedChoice
          options={[
            { value: 'Full', label: 'Full Cancellation' },
            { value: 'Partial', label: 'Partial Return' },
          ]}
          value={form.reversalType}
          onChange={handleModeChange}
          ariaLabel="Reversal type"
        />

        <Textarea
          label="Cancellation reason"
          required
          value={form.reason}
          onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
          placeholder="Explain why this farmer purchase is being cancelled (3–500 characters)"
          error={form.submitError && form.reason.trim().length < 3 ? 'Reason must be at least 3 characters.' : undefined}
        />

        <div className="space-y-2">
          <p className="text-sm font-semibold text-primary">Return inspection</p>
          <p className="text-xs text-secondary">
            Damaged or unsaleable returns are blocked pending owner approval of the refund rule. Enter 0 for
            damaged quantity to proceed with saleable returns.
          </p>
          <Table
            ariaLabel="Return inspection"
            data={remainingLines}
            getRowKey={(line) => line.id}
            className="text-xs"
            columns={[
              {
                id: 'product',
                header: 'Product',
                cell: (line) => {
                  const inspection = form.inspections[line.id];
                  return form.reversalType === 'Partial' ? (
                    <Checkbox
                      size="sm"
                      label={line.productName}
                      checked={inspection?.selected ?? false}
                      onChange={(event) =>
                        updateInspection(line.id, { selected: event.target.checked })
                      }
                      labelClassName="text-sm font-medium text-primary"
                    />
                  ) : (
                    <span className="font-medium text-primary">{line.productName}</span>
                  );
                },
              },
              {
                id: 'returnable',
                header: 'Returnable',
                cell: (line) => formatUnitQuantity(line.quantity - line.returnedQuantity, line.unit),
              },
              {
                id: 'returnQty',
                header: 'Return qty',
                cell: (line) => {
                  const remaining = line.quantity - line.returnedQuantity;
                  const inspection = form.inspections[line.id];
                  return (
                    <Input
                      type="number"
                      size="sm"
                      min={0}
                      max={remaining}
                      disabled={form.reversalType === 'Full'}
                      value={inspection?.returnQty ?? ''}
                      onChange={(event) =>
                        updateInspection(line.id, { returnQty: event.target.value })
                      }
                      containerClassName="w-24"
                    />
                  );
                },
              },
              {
                id: 'saleable',
                header: 'Saleable',
                cell: (line) => {
                  const remaining = line.quantity - line.returnedQuantity;
                  const inspection = form.inspections[line.id];
                  return (
                    <Input
                      type="number"
                      size="sm"
                      min={0}
                      value={inspection?.saleableQty ?? ''}
                      onChange={(event) => {
                        const next = event.target.value;
                        const returnQty = Number(inspection?.returnQty ?? remaining);
                        const saleable = Number(next);
                        updateInspection(line.id, {
                          saleableQty: next,
                          damagedQty:
                            form.reversalType === 'Full' &&
                            Number.isFinite(saleable) &&
                            saleable >= 0 &&
                            saleable <= remaining
                              ? String(Math.max(0, returnQty - saleable))
                              : inspection?.damagedQty ?? '0',
                        });
                      }}
                      containerClassName="w-24"
                    />
                  );
                },
              },
              {
                id: 'damaged',
                header: 'Damaged',
                cell: (line) => {
                  const inspection = form.inspections[line.id];
                  return (
                    <Input
                      type="number"
                      size="sm"
                      min={0}
                      value={inspection?.damagedQty ?? '0'}
                      onChange={(event) =>
                        updateInspection(line.id, { damagedQty: event.target.value })
                      }
                      containerClassName="w-24"
                    />
                  );
                },
              },
              {
                id: 'notes',
                header: 'Notes',
                cell: (line) => {
                  const inspection = form.inspections[line.id];
                  return (
                    <Input
                      type="text"
                      size="sm"
                      maxLength={500}
                      value={inspection?.notes ?? ''}
                      onChange={(event) => updateInspection(line.id, { notes: event.target.value })}
                      containerClassName="w-40"
                    />
                  );
                },
              },
            ]}
          />
        </div>

        {hasExpiredBatch && (
          <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
            <Alert tone="warning">
              <strong>Expired batch detected ({expiredBatches.length}).</strong> Expired stock will{' '}
              <strong>not</strong> return to sellable inventory. A full refund will be issued, and the
              expired quantity will be recorded as an approved write-off at original inventory cost.
              <div className="mt-1 text-xs">
                {expiredBatches
                  .map((b) => `${b.productName} (${b.batchNumber}, expired ${b.expiryDate})`)
                  .join(' · ')}
              </div>
            </Alert>
            <Textarea
              label="Mandatory write-off reason"
              required
              value={form.writeOffReason}
              onChange={(event) => setForm((prev) => ({ ...prev, writeOffReason: event.target.value }))}
              placeholder="Explain the approved expired-stock write-off (3–500 characters)"
              error={
                form.submitError && form.writeOffReason.trim().length < 3
                  ? 'Write-off reason must be at least 3 characters.'
                  : undefined
              }
            />
          </div>
        )}

        {isCashOrUpi && (
          <div className="space-y-3 rounded-xl border border-default p-3">
            <Checkbox
              size="sm"
              label={`Refund paid immediately (${purchase.paymentMethod === 'Cash' ? 'Cash' : 'UPI'})`}
              checked={form.confirmImmediateRefund}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, confirmImmediateRefund: event.target.checked }))
              }
              labelClassName="text-sm font-medium text-primary"
            />
            {form.confirmImmediateRefund ? (
              <Input
                label="Refund reference"
                required
                size="sm"
                maxLength={120}
                value={form.refundReference}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, refundReference: event.target.value }))
                }
              />
            ) : (
              <p className="text-xs text-secondary">
                Leave unchecked to record the reversal as Pending Refund. Confirm the payout later from the
                receipt or history screen.
              </p>
            )}
            <Textarea
              label="Refund remarks"
              maxLength={500}
              value={form.refundRemarks}
              onChange={(event) => setForm((prev) => ({ ...prev, refundRemarks: event.target.value }))}
            />
          </div>
        )}

        {form.submitError && <Alert tone="danger" variant="bordered">{form.submitError}</Alert>}
      </div>
    </Modal>
  );
}
