import { useFpcForm } from '../../../shared/forms/useFpcForm';
import {
  purchaseOrderCheckoutSchema,
  type PurchaseOrderCheckoutFormValues,
} from '../schemas/purchaseOrder.schema';
import { addDaysIso, getTodayIso, isoToDmy } from '../utils/supplierProcurement.utils';

interface UsePurchaseOrderFormOptions {
  defaultSupplierId?: string;
  defaultStoreId?: string;
}

export function usePurchaseOrderForm(options: UsePurchaseOrderFormOptions = {}) {
  const todayIso = getTodayIso();
  const expectedIso = addDaysIso(todayIso, 7);

  return useFpcForm<PurchaseOrderCheckoutFormValues>({
    schema: purchaseOrderCheckoutSchema,
    defaultValues: {
      supplierId: options.defaultSupplierId ?? '',
      storeId: options.defaultStoreId ?? '',
      orderDate: isoToDmy(todayIso),
      expectedDeliveryDate: isoToDmy(expectedIso),
      remarks: '',
    },
  });
}

export type UsePurchaseOrderFormReturn = ReturnType<typeof usePurchaseOrderForm>;
