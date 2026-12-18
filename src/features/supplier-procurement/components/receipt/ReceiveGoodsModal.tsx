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
import { useReceiveGoodsForm } from '../../hooks/useReceiveGoodsForm';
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
            acc: roundQuantity(Number(l.acceptedQuantity ?? 0)),
            rej: roundQuantity(Number(l.rejectedQuantity ?? 0)),
            dmg: roundQuantity(Number(l.damagedQuantity ?? 0)),
            reason: (l.rejectionReason ?? '').trim(),
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
      }),
    [watchedChallan, watchedInspector, watchedLines, watchedNotes, watchedOfficer]
  );

  const linesError = errors.lines as
    | {
        message?: string;
        [index: number]:
          | {
              receivingNow?: { message?: string };
              acceptedQuantity?: { message?: string };
              rejectedQuantity?: { message?: string };
              damagedQuantity?: { message?: string };
              rejectionReason?: { message?: string };
            }
          | undefined;
      }
    | undefined;

  const lineErrorMap: Record<string, string | undefined> = {};
  data.lines.forEach((line, index) => {
    const message = linesError?.[index]?.receivingNow?.message;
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

  const handleReceiveAll = () => {
    data.lines.forEach((line, index) => {
      setValue(`lines.${index}.receivingNow`, line.remainingQuantity, {
        shouldValidate: false,
        shouldDirty: true,
      });
      setValue(`lines.${index}.acceptedQuantity`, line.remainingQuantity, {
        shouldValidate: false,
        shouldDirty: true,
      });
      setValue(`lines.${index}.rejectedQuantity`, 0, {
        shouldValidate: false,
        shouldDirty: true,
      });
      setValue(`lines.${index}.damagedQuantity`, 0, {
        shouldValidate: false,
        shouldDirty: true,
      });
      setValue(`lines.${index}.rejectionReason`, '', {
        shouldValidate: false,
        shouldDirty: true,
      });
      clearErrors(`lines.${index}`);
    });
    clearErrors('lines');
  };

  const handleReceivingNowChange = (lineId: string, value: number) => {
    const index = data.lines.findIndex((line) => line.lineId === lineId);
    if (index < 0) return;
    const rec = Math.max(0, roundQuantity(value));
    const currentRej = Math.min(
      rec,
      Math.max(0, roundQuantity(Number(watchedLines[index]?.rejectedQuantity ?? 0)))
    );
    const nextAcc = Math.max(0, roundQuantity(rec - currentRej));
    const currentDmg = Math.min(
      currentRej,
      Math.max(0, roundQuantity(Number(watchedLines[index]?.damagedQuantity ?? 0)))
    );
    setValue(`lines.${index}.receivingNow`, rec, { shouldDirty: true });
    setValue(`lines.${index}.rejectedQuantity`, currentRej, { shouldDirty: true });
    setValue(`lines.${index}.acceptedQuantity`, nextAcc, { shouldDirty: true });
    setValue(`lines.${index}.damagedQuantity`, currentDmg, { shouldDirty: true });
    if (currentRej <= 0) {
      setValue(`lines.${index}.rejectionReason`, '', { shouldDirty: true });
    }
    clearErrors(`lines.${index}`);
  };

  const handleRejectedChange = (index: number, nextRejectedRaw: number) => {
    const rec = Math.max(0, roundQuantity(Number(watchedLines[index]?.receivingNow ?? 0)));
    const rej = Math.min(rec, Math.max(0, roundQuantity(nextRejectedRaw)));
    const acc = Math.max(0, roundQuantity(rec - rej));
    const dmg = Math.min(
      rej,
      Math.max(0, roundQuantity(Number(watchedLines[index]?.damagedQuantity ?? 0)))
    );
    setValue(`lines.${index}.rejectedQuantity`, rej, { shouldDirty: true });
    setValue(`lines.${index}.acceptedQuantity`, acc, { shouldDirty: true });
    setValue(`lines.${index}.damagedQuantity`, dmg, { shouldDirty: true });
    if (rej <= 0) {
      setValue(`lines.${index}.rejectionReason`, '', { shouldDirty: true });
    }
    clearErrors(`lines.${index}`);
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
        const acc = roundQuantity(Number(lineValues?.acceptedQuantity ?? raw));
        const rej = roundQuantity(Number(lineValues?.rejectedQuantity ?? 0));
        const dmg = roundQuantity(Number(lineValues?.damagedQuantity ?? 0));
        const reason = (lineValues?.rejectionReason ?? '').trim();
        if (roundQuantity(acc + rej) !== raw) {
          setError(`lines.${index}.acceptedQuantity`, {
            type: 'manual',
            message: 'Accepted + Rejected must equal Receiving Now.',
          });
          hasLineError = true;
          return;
        }
        if (dmg > rej + 0.0001) {
          setError(`lines.${index}.damagedQuantity`, {
            type: 'manual',
            message: 'Damaged cannot exceed Rejected.',
          });
          hasLineError = true;
          return;
        }
        if (rej > 0 && reason.length === 0) {
          setError(`lines.${index}.rejectionReason`, {
            type: 'manual',
            message: 'Rejection reason is required.',
          });
          hasLineError = true;
          return;
        }
        payloadLines.push({
          purchaseOrderLineId: line.lineId,
          receivingNow: raw,
          acceptedQuantity: acc,
          rejectedQuantity: rej,
          damagedQuantity: dmg,
          rejectionReason: rej > 0 ? reason : null,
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
      acceptedQuantity: roundQuantity(Number(watchedLines[index]?.acceptedQuantity ?? 0)),
      rejectedQuantity: roundQuantity(Number(watchedLines[index]?.rejectedQuantity ?? 0)),
      damagedQuantity: roundQuantity(Number(watchedLines[index]?.damagedQuantity ?? 0)),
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
        <button
          type="button"
          className="sp-link-button"
          onClick={handleReceiveAll}
          disabled={isSubmitting}
        >
          Receive All Remaining Outstanding
        </button>
      </div>

      {linesError?.message && <Alert tone="danger">{linesError.message}</Alert>}

      <ReceiveQuantityTable
        rows={rows}
        errors={lineErrorMap}
        onChange={handleReceivingNowChange}
      />

      {activeInspectionLines.length > 0 && (
        <div className="sp-receive-inspection-list" aria-label="Quality inspection breakdown">
          <p className="text-xs font-semibold text-primary">
            Quality Inspection Breakdown (Accepted quantity posts to inventory; Rejected closes line
            without stocking)
          </p>
          {activeInspectionLines.map(({ line, index, acceptedQuantity, rejectedQuantity, damagedQuantity }) => {
            const lineErr = linesError?.[index];
            return (
              <div key={line.lineId} className="sp-receive-inspection-row">
                <div>
                  <p className="text-xs font-semibold text-primary">{line.productName}</p>
                  <p className="text-[11px] text-secondary">
                    Accepted: {formatUnitQuantity(acceptedQuantity, line.unit)}
                  </p>
                  {lineErr?.acceptedQuantity?.message && (
                    <p className="text-[11px] font-medium text-danger">
                      {lineErr.acceptedQuantity.message}
                    </p>
                  )}
                </div>

                <Input
                  type="number"
                  size="sm"
                  label={`Accepted (${line.unit})`}
                  value={acceptedQuantity}
                  disabled
                  readOnly
                />

                <Input
                  type="number"
                  size="sm"
                  min={0}
                  step="any"
                  label={`Rejected (${line.unit})`}
                  value={rejectedQuantity}
                  error={lineErr?.rejectedQuantity?.message}
                  onChange={(event) => {
                    const parsed = Number(event.target.value || 0);
                    handleRejectedChange(index, Number.isFinite(parsed) ? parsed : 0);
                  }}
                />

                <Input
                  type="number"
                  size="sm"
                  min={0}
                  max={rejectedQuantity}
                  step="any"
                  label={`Damaged (${line.unit})`}
                  value={damagedQuantity}
                  disabled={rejectedQuantity <= 0}
                  error={lineErr?.damagedQuantity?.message}
                  onChange={(event) => {
                    const parsed = Number(event.target.value || 0);
                    const safe = Math.min(rejectedQuantity, Math.max(0, roundQuantity(parsed)));
                    setValue(`lines.${index}.damagedQuantity`, safe, { shouldDirty: true });
                    clearErrors(`lines.${index}.damagedQuantity`);
                  }}
                />

                {rejectedQuantity > 0 ? (
                  <Input
                    size="sm"
                    label="Rejection Reason *"
                    placeholder="e.g. Torn bags / moisture damage"
                    error={lineErr?.rejectionReason?.message}
                    {...register(`lines.${index}.rejectionReason`)}
                  />
                ) : (
                  <div className="pt-6 text-[11px] text-secondary">All units accepted</div>
                )}
              </div>
            );
          })}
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
