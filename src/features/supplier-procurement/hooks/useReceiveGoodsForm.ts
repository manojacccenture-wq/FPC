import { useFieldArray } from 'react-hook-form';
import { useFpcForm } from '../../../shared/forms/useFpcForm';
import {
  goodsReceiptSchema,
  type GoodsReceiptFormValues,
} from '../schemas/goodsReceipt.schema';
import type { ReceivableLineDto } from '../types/supplierProcurement.types';

interface UseReceiveGoodsFormOptions {
  lines: ReadonlyArray<ReceivableLineDto>;
  defaultReceivingOfficer?: string;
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
        receivingNow: 0,
        acceptedQuantity: 0,
        rejectedQuantity: 0,
        damagedQuantity: 0,
        rejectionReason: '',
      })),
    },
  });

  const fieldArray = useFieldArray({
    control: form.control,
    name: 'lines',
  });

  const receiveAll = () => {
    for (let index = 0; index < lines.length; index += 1) {
      const rem = lines[index].remainingQuantity;
      form.setValue(`lines.${index}.receivingNow`, rem, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.acceptedQuantity`, rem, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.rejectedQuantity`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.damagedQuantity`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.rejectionReason`, '', {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  };

  const clearAll = () => {
    for (let index = 0; index < lines.length; index += 1) {
      form.setValue(`lines.${index}.receivingNow`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.acceptedQuantity`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.rejectedQuantity`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.damagedQuantity`, 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`lines.${index}.rejectionReason`, '', {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  };

  return { ...form, fieldArray, receiveAll, clearAll };
}

export type UseReceiveGoodsFormReturn = ReturnType<typeof useReceiveGoodsForm>;
