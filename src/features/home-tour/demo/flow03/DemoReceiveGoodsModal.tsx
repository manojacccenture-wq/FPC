import React, { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import { Alert, Button, FormField, Input, Modal } from '../../../../shared/components';
import { BatchReceiptLineCard } from '../../../supplier-procurement/components/receipt/BatchReceiptLineCard';
import type { GoodsReceiptBatchFormValues } from '../../../supplier-procurement/schemas/goodsReceipt.schema';
import { roundQuantity } from '../../../supplier-procurement/utils/supplierProcurement.utils';
import type { DemoPurchaseOrder } from '../demo.types';
import { toReceivableLineViews, type SimulateGoodsReceiptPayload } from '../demoService';

export interface DemoReceiveGoodsModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: DemoPurchaseOrder | null;
  onConfirm: (payload: SimulateGoodsReceiptPayload) => void;
}

interface DemoLineDraft {
  receivingNow: number;
  batches: GoodsReceiptBatchFormValues[];
}

function makeDefaultBatch(qty: number): GoodsReceiptBatchFormValues {
  return {
    batchNumber: 'DEMO-BATCH-2026-A1',
    manufacturingDate: '2026-11-01',
    expiryDate: '2027-11-01',
    receivedQuantity: qty,
    acceptedQuantity: qty,
    rejectedQuantity: 0,
    damagedQuantity: 0,
    rejectionReason: '',
  };
}

export const DemoReceiveGoodsModal: React.FC<DemoReceiveGoodsModalProps> = ({
  isOpen,
  onClose,
  order,
  onConfirm,
}) => {
  const receivableLines = useMemo(
    () => (order ? toReceivableLineViews(order) : []),
    [order]
  );

  const [challanNumber, setChallanNumber] = useState('DEMO-DC-2026-01');
  const [receivingOfficer, setReceivingOfficer] = useState('Sample Receiving Officer');
  const [inspectorName, setInspectorName] = useState('Sample Quality Inspector');
  const [notes, setNotes] = useState('Sample inspection — Bay A2 (NOT POSTED)');
  const [draftsByOrderKey, setDraftsByOrderKey] = useState<Record<string, Record<string, DemoLineDraft>>>({});
  const [error, setError] = useState<string | null>(null);

  if (!order) return null;

  const orderKey = order.id;
  const lineDrafts: Record<string, DemoLineDraft> =
    draftsByOrderKey[orderKey] ??
    Object.fromEntries(
      receivableLines.map((line) => [
        line.lineId,
        {
          receivingNow: line.remainingQuantity,
          batches: [makeDefaultBatch(line.remainingQuantity)],
        },
      ])
    );

  const updateLineDraft = (lineId: string, next: DemoLineDraft) => {
    setDraftsByOrderKey((prev) => ({
      ...prev,
      [orderKey]: {
        ...lineDrafts,
        [lineId]: next,
      },
    }));
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challanNumber.trim()) {
      setError('Enter a sample Delivery Challan / Invoice number.');
      return;
    }

    const submittedLines: SimulateGoodsReceiptPayload['lines'] = [];
    for (const line of receivableLines) {
      if (line.remainingQuantity <= 0) continue;
      const draft = lineDrafts[line.lineId];
      if (!draft || draft.receivingNow <= 0) continue;

      if (draft.receivingNow > line.remainingQuantity) {
        setError(`${line.productName}: receiving qty exceeds remaining qty.`);
        return;
      }

      const allocated = roundQuantity(
        draft.batches.reduce((s, b) => s + Number(b.receivedQuantity || 0), 0)
      );
      if (allocated !== roundQuantity(draft.receivingNow)) {
        setError(`${line.productName}: batch quantities must equal receiving qty.`);
        return;
      }

      for (const batch of draft.batches) {
        if ((line.isBatchTracked ?? true) && !batch.batchNumber.trim()) {
          setError(`${line.productName}: batch number is required.`);
          return;
        }
        if (batch.rejectedQuantity > 0 && !batch.rejectionReason?.trim()) {
          setError(`${line.productName}: enter a reason for rejected/damaged quantity.`);
          return;
        }
      }

      submittedLines.push({
        purchaseOrderLineId: line.lineId,
        receivingNow: draft.receivingNow,
        batches: draft.batches.map((b) => ({
          batchNumber: b.batchNumber ?? '',
          manufacturingDate: b.manufacturingDate ?? '',
          expiryDate: b.expiryDate ?? '',
          receivedQuantity: b.receivedQuantity,
          acceptedQuantity: b.acceptedQuantity,
          rejectedQuantity: b.rejectedQuantity,
          damagedQuantity: b.damagedQuantity,
          rejectionReason: b.rejectionReason ?? '',
        })),
      });
    }

    if (submittedLines.length === 0) {
      setError('Enter at least one line with quantity greater than 0.');
      return;
    }

    setError(null);
    onConfirm({
      orderId: order.id,
      challanNumber,
      receivingOfficer,
      inspectorName,
      notes,
      lines: submittedLines,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      showCloseButton
      title={
        <span className="inline-flex items-center gap-2">
          <Package className="h-5 w-5 text-brand" aria-hidden="true" />
          Receive Goods & Inward Stock · {order.poNumber} (DEMO)
        </span>
      }
      description="Simulated quality inspection & batch capture. No real stock ledger or database update occurs."
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="demo-receive-goods-form" variant="primary" size="sm">
            Simulate Confirm Goods Receipt
          </Button>
        </div>
      }
    >
      <form id="demo-receive-goods-form" onSubmit={handleConfirm} className="space-y-4">
        <Alert tone="warning" variant="bordered">
          <strong>DEMO MODE · NOT POSTED:</strong> Only accepted quantities would be posted into
          real warehouse stock. This simulation generates a preview GRN only.
        </Alert>

        {error && (
          <Alert tone="danger" variant="bordered">
            {error}
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-default bg-neutral-50 p-3 text-xs">
          <div>
            <span className="block font-semibold text-secondary">SUPPLIER (SAMPLE)</span>
            <span className="font-semibold text-primary">{order.supplierName}</span>
          </div>
          <div>
            <span className="block font-semibold text-secondary">DELIVERY STORE (SAMPLE)</span>
            <span className="font-semibold text-primary">{order.storeName}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Delivery Challan / Invoice No." required>
            <Input
              size="sm"
              value={challanNumber}
              onChange={(e) => setChallanNumber(e.target.value)}
            />
          </FormField>
          <FormField label="Receiving Officer">
            <Input
              size="sm"
              value={receivingOfficer}
              onChange={(e) => setReceivingOfficer(e.target.value)}
            />
          </FormField>
          <FormField label="Quality Inspector Name">
            <Input
              size="sm"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
            />
          </FormField>
          <FormField label="Warehouse Bay / Inspection Notes">
            <Input size="sm" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
        </div>

        <div className="space-y-4" data-tour="demo-grn-batch-cards">
          {receivableLines
            .filter((line) => line.remainingQuantity > 0)
            .map((line) => {
              const draft = lineDrafts[line.lineId] ?? {
                receivingNow: line.remainingQuantity,
                batches: [makeDefaultBatch(line.remainingQuantity)],
              };

              return (
                <BatchReceiptLineCard
                  key={line.lineId}
                  line={line}
                  receivingNow={draft.receivingNow}
                  batches={draft.batches}
                  isSubmitting={false}
                  onAddBatch={() => {
                    updateLineDraft(line.lineId, {
                      ...draft,
                      batches: [
                        ...draft.batches,
                        {
                          ...makeDefaultBatch(0),
                          batchNumber: `DEMO-BATCH-2026-A${draft.batches.length + 1}`,
                        },
                      ],
                    });
                  }}
                  onRemoveBatch={(batchIndex) => {
                    const remaining = draft.batches.filter((_, idx) => idx !== batchIndex);
                    const total = roundQuantity(
                      remaining.reduce((s, b) => s + Number(b.receivedQuantity || 0), 0)
                    );
                    updateLineDraft(line.lineId, {
                      receivingNow: total,
                      batches: remaining,
                    });
                  }}
                  onBatchChange={(batchIndex, patch) => {
                    const nextBatches = draft.batches.map((b, idx) =>
                      idx === batchIndex ? { ...b, ...patch } : b
                    );
                    const total = roundQuantity(
                      nextBatches.reduce((s, b) => s + Number(b.receivedQuantity || 0), 0)
                    );
                    updateLineDraft(line.lineId, {
                      receivingNow: total,
                      batches: nextBatches,
                    });
                  }}
                />
              );
            })}
        </div>
      </form>
    </Modal>
  );
};
