import { useFieldArray } from 'react-hook-form';
import { useFpcForm } from '../../../shared/forms/useFpcForm';
import {
  goodsReceiptSchema,
  type GoodsReceiptBatchFormValues,
  type GoodsReceiptFormValues,
} from '../schemas/goodsReceipt.schema';
import type { ReceivableLineDto } from '../types/supplierProcurement.types';

interface UseReceiveGoodsFormOptions {
  lines: ReadonlyArray<ReceivableLineDto>;
  defaultReceivingOfficer?: string;
}

export function createEmptyBatchRow(quantity = 0): GoodsReceiptBatchFormValues {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  return {
    batchNumber: '',
    expiryDate: '',
    manufacturingDate: '',
    receivedQuantity: safeQty,
    acceptedQuantity: safeQty,
    rejectedQuantity: 0,
    damagedQuantity: 0,
    rejectionReason: '',
  };
}

export function useReceiveGoodsForm({
  lines,
  defaultReceivingOfficer,
}: UseReceiveGoodsFormOptions) {
  const form = useFpcForm<GoodsReceiptFormValues>({
    schema: goodsReceiptSchema,
    defaultValues: {
      deliveryChallanNumber: '',
      receivingOfficer: defaultReceivingOfficer ?? '',
      inspectorName: defaultReceivingOfficer ?? '',
      inspectionNotes: '',
      lines: lines.map((line) => ({
        purchaseOrderLineId: line.lineId,
        isBatchTracked: line.isBatchTracked ?? true,
        isExpiryTracked: line.isExpiryTracked ?? false,
        isManufacturingDateTracked: line.isManufacturingDateTracked ?? false,
        receivingNow: 0,
        batches: [createEmptyBatchRow(0)],
      })),
    },
  });

  const fieldArray = useFieldArray({
    control: form.control,
    name: 'lines',
  });

  return { ...form, fieldArray };
}

export type UseReceiveGoodsFormReturn = ReturnType<typeof useReceiveGoodsForm>;
