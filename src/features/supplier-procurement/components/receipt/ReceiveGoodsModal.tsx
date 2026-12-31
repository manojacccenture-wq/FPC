import { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import {
  Alert,
  Button,
  InfoStrip,
  Input,
  Modal,
  PageLoadingFallback,
  ReceiveQuantityTable,
  type ReceiveQuantityRow,
} from '../../../../shared/components';
import { useApiErrorHandler } from '../../../../shared/forms/useApiErrorHandler';
import { useAppSelector } from '../../../../app/store/hooks';
import {
  useCreateGoodsReceiptMutation,
  useGetReceivableLinesQuery,
} from '../../api/purchaseOrdersApi';
import { createEmptyBatchRow, useReceiveGoodsForm } from '../../hooks/useReceiveGoodsForm';
import type { GoodsReceiptBatchFormValues } from '../../schemas/goodsReceipt.schema';
import { BatchReceiptLineCard, type LineErrorShape } from './BatchReceiptLineCard';
import type {
  CreateGoodsReceiptLineRequest,
  GoodsReceiptResultDto,
  PurchaseOrderReceivableDto,
} from '../../types/supplierProcurement.types';
import {
  buildStablePayloadFingerprint,
  clearScopedIdempotencyKey,
  extractApiErrorMessage,
  formatUnitQuantity,
  getOrCreateScopedIdempotencyKey,
  roundQuantity,
} from '../../utils/supplierProcurement.utils';

export interface ReceiveGoodsModalProps {
  isOpen: boolean;
  poId: string;
  poNumber?: string;
  onClose: () => void;
  onSuccess: (result: GoodsReceiptResultDto) => void;
}

export function ReceiveGoodsModal({
  isOpen,
  poId,
  poNumber,
  onClose,
  onSuccess,
}: ReceiveGoodsModalProps) {
  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetReceivableLinesQuery(poId, { skip: !isOpen || !poId });

  const resolvedPoNumber = poNumber || data?.poNumber || '';
  const title = (
    <span className="inline-flex items-center gap-2">
      <Package className="h-5 w-5 text-brand" aria-hidden="true" />
      Receive Goods &amp; Inward Stock{resolvedPoNumber ? ` · ${resolvedPoNumber}` : ''}
    </span>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      showCloseButton
      size="2xl"
      className="sp-document-modal"
      bodyClassName="bg-white"
    >
      {isLoading || (isFetching && !data) ? (
        <PageLoadingFallback />
      ) : isError || !data ? (
        <div className="space-y-3">
          <Alert tone="danger">Receive goods data could not be loaded.</Alert>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button type="button" variant="primary" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : data.lines.length === 0 ? (
        <div className="space-y-3">
          <Alert tone="info">
            No outstanding quantities remain for this purchase order.
          </Alert>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <ReceiveGoodsForm
          key={`${data.purchaseOrderId}-${data.lines
            .map((line) => `${line.lineId}:${line.remainingQuantity}`)
            .join('|')}`}
          data={data}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

interface ReceiveGoodsFormProps {
  data: PurchaseOrderReceivableDto;
  onClose: () => void;
  onSuccess: (result: GoodsReceiptResultDto) => void;
}

function ReceiveGoodsForm({ data, onClose, onSuccess }: ReceiveGoodsFormProps) {
  const currentUserName = useAppSelector((state) => state.auth.currentUser?.fullName ?? '');
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId ?? 'anon');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createReceipt, { isLoading: isSubmitting }] = useCreateGoodsReceiptMutation();
  const { handleApiError } = useApiErrorHandler();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useReceiveGoodsForm({
    lines: data.lines,
    defaultReceivingOfficer: currentUserName,
  });

  const rawWatchedLines = watch('lines');
  const watchedLines = useMemo(() => rawWatchedLines ?? [], [rawWatchedLines]);
  const watchedChallan = watch('deliveryChallanNumber') ?? '';
  const watchedOfficer = watch('receivingOfficer') ?? '';
  const watchedInspector = watch('inspectorName') ?? '';
  const watchedNotes = watch('inspectionNotes') ?? '';

  const receiptIdempotencyScope = `gr:${activeFpcId}:${data.purchaseOrderId}`;
  const receiptFingerprint = useMemo(
    () =>
      buildStablePayloadFingerprint({
        challan: watchedChallan.trim().toUpperCase(),
        officer: watchedOfficer.trim(),
        inspector: watchedInspector.trim(),
        notes: watchedNotes.trim(),
        lines: watchedLines
          .filter((l) => Number(l?.receivingNow ?? 0) > 0)
          .map((l) => ({
            id: l.purchaseOrderLineId,
            rec: roundQuantity(Number(l.receivingNow ?? 0)),
            batches: (l.batches ?? []).map((b) => ({
              batch: (b.batchNumber ?? '').trim().toUpperCase(),
              expiry: (b.expiryDate ?? '').trim(),
              mfg: (b.manufacturingDate ?? '').trim(),
              rec: roundQuantity(Number(b.receivedQuantity ?? 0)),
              acc: roundQuantity(Number(b.acceptedQuantity ?? 0)),
              rej: roundQuantity(Number(b.rejectedQuantity ?? 0)),
              dmg: roundQuantity(Number(b.damagedQuantity ?? 0)),
              reason: (b.rejectionReason ?? '').trim(),
            })),
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
      }),
    [watchedChallan, watchedInspector, watchedLines, watchedNotes, watchedOfficer]
  );

  const linesError = errors.lines as
    | {
        message?: string;
        [index: number]: LineErrorShape | undefined;
      }
    | undefined;

  const lineErrorMap: Record<string, string | undefined> = {};
  data.lines.forEach((line, index) => {
    const message = linesError?.[index]?.receivingNow?.message ?? linesError?.[index]?.batches?.message;
    if (message) lineErrorMap[line.lineId] = message;
  });

  const rows: ReceiveQuantityRow[] = data.lines.map((line, index) => ({
    lineId: line.lineId,
    productName: line.productName,
    packDescription: line.packDescription,
    ordered: line.quantity,
    unit: line.unit,
    received: line.receivedQuantity,
    remaining: line.remainingQuantity,
    receivingNow: Number(watchedLines[index]?.receivingNow ?? 0),
  }));

  const syncLineReceivingQuantity = (index: number, rec: number) => {
    const currentBatches = watchedLines[index]?.batches ?? [createEmptyBatchRow(0)];
    setValue(`lines.${index}.receivingNow`, rec, { shouldDirty: true });

    if (currentBatches.length <= 1) {
      const existing = currentBatches[0] ?? createEmptyBatchRow(rec);
      const nextRej = Math.min(rec, Math.max(0, roundQuantity(Number(existing.rejectedQuantity ?? 0))));
      const nextAcc = Math.max(0, roundQuantity(rec - nextRej));
      const nextDmg = Math.min(nextRej, Math.max(0, roundQuantity(Number(existing.damagedQuantity ?? 0))));
      setValue(
        `lines.${index}.batches`,
        [
          {
            ...existing,
            receivedQuantity: rec,
            acceptedQuantity: nextAcc,
            rejectedQuantity: nextRej,
            damagedQuantity: nextDmg,
            rejectionReason: nextRej > 0 ? existing.rejectionReason : '',
          },
        ],
        { shouldDirty: true }
      );
    }
    clearErrors(`lines.${index}`);
    clearErrors('lines');
  };

  const handleReceiveAll = () => {
    data.lines.forEach((line, index) => {
      const rem = line.remainingQuantity;
      const existing = watchedLines[index]?.batches?.[0] ?? createEmptyBatchRow(rem);
      setValue(`lines.${index}.receivingNow`, rem, { shouldDirty: true });
      setValue(
        `lines.${index}.batches`,
        [
          {
            ...existing,
            receivedQuantity: rem,
            acceptedQuantity: rem,
            rejectedQuantity: 0,
            damagedQuantity: 0,
            rejectionReason: '',
          },
        ],
        { shouldDirty: true }
      );
      clearErrors(`lines.${index}`);
    });
    clearErrors('lines');
  };

  const handleReceivingNowChange = (lineId: string, value: number) => {
    const index = data.lines.findIndex((line) => line.lineId === lineId);
    if (index < 0) return;
    syncLineReceivingQuantity(index, Math.max(0, roundQuantity(value)));
  };

  const handleAddBatch = (lineIndex: number) => {
    const lineReceiving = roundQuantity(Number(watchedLines[lineIndex]?.receivingNow ?? 0));
    const currentBatches = watchedLines[lineIndex]?.batches ?? [];
    const allocated = roundQuantity(
      currentBatches.reduce((sum, b) => sum + Number(b?.receivedQuantity ?? 0), 0)
    );
    const remainingToAllocate = Math.max(0, roundQuantity(lineReceiving - allocated));
    setValue(
      `lines.${lineIndex}.batches`,
      [...currentBatches, createEmptyBatchRow(remainingToAllocate)],
      { shouldDirty: true }
    );
    clearErrors(`lines.${lineIndex}.batches`);
  };

  const handleRemoveBatch = (lineIndex: number, batchIndex: number) => {
    const currentBatches = watchedLines[lineIndex]?.batches ?? [];
    if (currentBatches.length <= 1) return;
    const nextBatches = currentBatches.filter((_, idx) => idx !== batchIndex);
    setValue(`lines.${lineIndex}.batches`, nextBatches, { shouldDirty: true });
    clearErrors(`lines.${lineIndex}.batches`);
  };

  const handleBatchChange = (
    lineIndex: number,
    batchIndex: number,
    patch: Partial<GoodsReceiptBatchFormValues>
  ) => {
    const currentBatches = [...(watchedLines[lineIndex]?.batches ?? [])];
    const target = currentBatches[batchIndex];
    if (!target) return;
    currentBatches[batchIndex] = { ...target, ...patch };
    setValue(`lines.${lineIndex}.batches`, currentBatches, { shouldDirty: true });
    clearErrors(`lines.${lineIndex}.batches`);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    let hasLineError = false;
    const payloadLines: CreateGoodsReceiptLineRequest[] = [];

    data.lines.forEach((line, index) => {
      const lineValues = values.lines?.[index];
      const raw = roundQuantity(Number(lineValues?.receivingNow ?? 0));
      if (!Number.isFinite(raw) || raw < 0) {
        setError(`lines.${index}.receivingNow`, {
          type: 'manual',
          message: 'Enter zero or a positive quantity.',
        });
        hasLineError = true;
        return;
      }
      if (raw > line.remainingQuantity + 0.000001) {
        setError(`lines.${index}.receivingNow`, {
          type: 'manual',
          message: `Cannot exceed remaining ${formatUnitQuantity(line.remainingQuantity, line.unit)}.`,
        });
        hasLineError = true;
        return;
      }
      if (raw > 0) {
        const batches = lineValues?.batches ?? [];
        const totalAcc = roundQuantity(batches.reduce((s, b) => s + Number(b.acceptedQuantity ?? 0), 0));
        const totalRej = roundQuantity(batches.reduce((s, b) => s + Number(b.rejectedQuantity ?? 0), 0));
        const totalDmg = roundQuantity(batches.reduce((s, b) => s + Number(b.damagedQuantity ?? 0), 0));
        const firstReason = batches.find((b) => b.rejectionReason.trim().length > 0)?.rejectionReason.trim() ?? null;

        payloadLines.push({
          purchaseOrderLineId: line.lineId,
          receivingNow: raw,
          acceptedQuantity: totalAcc,
          rejectedQuantity: totalRej,
          damagedQuantity: totalDmg,
          rejectionReason: totalRej > 0 ? firstReason : null,
          batches: batches.map((b) => ({
            batchNumber: (line.isBatchTracked ?? true) ? b.batchNumber.trim() : null,
            expiryDate: b.expiryDate.trim() || null,
            manufacturingDate: b.manufacturingDate.trim() || null,
            receivedQuantity: roundQuantity(Number(b.receivedQuantity ?? 0)),
            acceptedQuantity: roundQuantity(Number(b.acceptedQuantity ?? 0)),
            rejectedQuantity: roundQuantity(Number(b.rejectedQuantity ?? 0)),
            damagedQuantity: roundQuantity(Number(b.damagedQuantity ?? 0)),
            rejectionReason: Number(b.rejectedQuantity ?? 0) > 0 ? b.rejectionReason.trim() : null,
          })),
        });
      }
    });

    if (hasLineError) return;
    if (payloadLines.length === 0) {
      setError('lines', {
        type: 'manual',
        message: 'Enter a receiving quantity greater than zero for at least one line.',
      });
      return;
    }

    const stableIdempotencyKey = getOrCreateScopedIdempotencyKey(
      receiptIdempotencyScope,
      receiptFingerprint
    );

    try {
      const result = await createReceipt({
        id: data.purchaseOrderId,
        body: {
          deliveryChallanNumber: values.deliveryChallanNumber.trim(),
          receivingOfficer: values.receivingOfficer.trim() || null,
          inspectorName: values.inspectorName.trim() || null,
          inspectionNotes: values.inspectionNotes.trim() || null,
          lines: payloadLines,
          idempotencyKey: stableIdempotencyKey,
        },
      }).unwrap();
      clearScopedIdempotencyKey(receiptIdempotencyScope);
      onSuccess(result);
    } catch (error) {
      const fallback = extractApiErrorMessage(error, 'Unable to confirm goods receipt.');
      handleApiError(error, fallback);
      setSubmitError(fallback);
    }
  });

  const activeInspectionLines = data.lines
    .map((line, index) => ({
      line,
      index,
      receivingNow: roundQuantity(Number(watchedLines[index]?.receivingNow ?? 0)),
      batches: watchedLines[index]?.batches ?? [createEmptyBatchRow(0)],
    }))
    .filter((entry) => entry.receivingNow > 0);

  return (
    <form className="sp-receive-form" onSubmit={onSubmit} noValidate>
      <div className="sp-receive-entity-strip">
        <div>
          <p className="sp-receive-entity-strip__label">SUPPLIER</p>
          <p className="sp-receive-entity-strip__value">{data.supplierName || '—'}</p>
        </div>
        <div>
          <p className="sp-receive-entity-strip__label">DELIVERY WAREHOUSE</p>
          <p className="sp-receive-entity-strip__value">{data.storeName || '—'}</p>
        </div>
      </div>

      {submitError && <Alert tone="danger">{submitError}</Alert>}

      <div className="sp-checkout-grid-2">
        <Input
          label="Delivery Challan / Invoice No. *"
          required
          placeholder="e.g. DC-53767"
          error={errors.deliveryChallanNumber?.message}
          {...register('deliveryChallanNumber')}
        />
        <Input
          label="Receiving Officer"
          placeholder="Name of receiving officer"
          error={errors.receivingOfficer?.message}
          {...register('receivingOfficer')}
        />
      </div>

      <div className="sp-checkout-grid-2">
        <Input
          label="Quality Inspector Name"
          placeholder="Name of officer performing quality check"
          error={errors.inspectorName?.message}
          {...register('inspectorName')}
        />
        <Input
          label="Warehouse Bay / Inspection Notes (Optional)"
          placeholder="e.g. Inspected and stacked in Bay A2. Bags intact."
          error={errors.inspectionNotes?.message}
          {...register('inspectionNotes')}
        />
      </div>

      <div className="sp-receive-table-head">
        <p className="sp-receive-table-head__title">Item Quantities &amp; Quality Inspection</p>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
          onClick={handleReceiveAll}
          disabled={isSubmitting}
        >
          Receive All Remaining Outstanding
        </Button>
      </div>

      {linesError?.message && <Alert tone="danger">{linesError.message}</Alert>}

      <ReceiveQuantityTable
        rows={rows}
        errors={lineErrorMap}
        onChange={handleReceivingNowChange}
      />

      {activeInspectionLines.length > 0 && (
        <div className="sp-receive-inspection-list" aria-label="Batch details and quality inspection breakdown">
          <p className="text-xs font-semibold text-primary">
            Batch Details &amp; Quality Inspection (Accepted quantity posts to warehouse stock;
            Rejected/Expired quantities are recorded without stocking)
          </p>
          {activeInspectionLines.map(({ line, index, receivingNow, batches }) => (
            <BatchReceiptLineCard
              key={line.lineId}
              line={line}
              receivingNow={receivingNow}
              batches={batches}
              lineError={linesError?.[index]}
              isSubmitting={isSubmitting}
              onAddBatch={() => handleAddBatch(index)}
              onRemoveBatch={(batchIndex) => handleRemoveBatch(index, batchIndex)}
              onBatchChange={(batchIndex, patch) => handleBatchChange(index, batchIndex, patch)}
            />
          ))}
        </div>
      )}

      <InfoStrip>
        Only accepted quantities will be posted into warehouse input inventory and update the stock
        ledger. Rejected and damaged goods are audited but excluded from available stock.
      </InfoStrip>

      <div className="sp-checkout-actions">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={isSubmitting} loadingText="Confirming...">
          Confirm Goods Receipt &amp; Update Inventory
        </Button>
      </div>
    </form>
  );
}
