import { useState } from 'react';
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
  GoodsReceiptResultDto,
  PurchaseOrderReceivableDto,
} from '../../types/supplierProcurement.types';
import {
  createIdempotencyKey,
  extractApiErrorMessage,
  formatUnitQuantity,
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
  const [idempotencyKey] = useState(() => createIdempotencyKey());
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

  const watchedLines = watch('lines') ?? [];
  const linesError = errors.lines as
    | { message?: string; [index: number]: { receivingNow?: { message?: string } } | undefined }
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
      clearErrors(`lines.${index}.receivingNow`);
    });
    clearErrors('lines');
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    let hasLineError = false;
    const payloadLines: Array<{ purchaseOrderLineId: string; receivingNow: number }> = [];

    data.lines.forEach((line, index) => {
      const raw = Number(values.lines?.[index]?.receivingNow ?? 0);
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
        payloadLines.push({ purchaseOrderLineId: line.lineId, receivingNow: raw });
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

    try {
      const result = await createReceipt({
        id: data.purchaseOrderId,
        body: {
          deliveryChallanNumber: values.deliveryChallanNumber.trim(),
          receivingOfficer: values.receivingOfficer.trim() || null,
          inspectionNotes: values.inspectionNotes.trim() || null,
          lines: payloadLines,
          idempotencyKey,
        },
      }).unwrap();
      onSuccess(result);
    } catch (error) {
      const fallback = extractApiErrorMessage(error, 'Unable to confirm goods receipt.');
      handleApiError(error, fallback);
      setSubmitError(fallback);
    }
  });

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

      <Input
        label="Warehouse Bay / Inspection Notes (Optional)"
        placeholder="e.g. Inspected and stacked in Bay A2. Bags intact."
        error={errors.inspectionNotes?.message}
        {...register('inspectionNotes')}
      />

      <div className="sp-receive-table-head">
        <p className="sp-receive-table-head__title">Item Quantities to Inward into Inventory</p>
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
        onChange={(lineId, value) => {
          const index = data.lines.findIndex((line) => line.lineId === lineId);
          if (index < 0) return;
          setValue(`lines.${index}.receivingNow`, value, { shouldDirty: true });
          clearErrors(`lines.${index}.receivingNow`);
        }}
      />

      <InfoStrip>
        Confirming receipt will immediately update warehouse input stock and log an Inward
        Inventory Event.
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
