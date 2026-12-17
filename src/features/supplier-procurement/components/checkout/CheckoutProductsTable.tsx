import { ReadOnlyLineTable, type ReadOnlyLineRow } from '../../../../shared/components';
import { INPUT_CATEGORY_LABELS } from '../../constants/catalogueCategories';
import type { CartPricingLine } from '../../types/supplierProcurement.types';

import { formatGstPercent } from '../../utils/supplierProcurement.utils';

export interface CheckoutProductsTableProps {
  lines: ReadonlyArray<CartPricingLine>;
}

export function CheckoutProductsTable({ lines }: CheckoutProductsTableProps) {
  const rows: ReadOnlyLineRow[] = lines.map((line) => ({
    id: line.productId,
    productName: line.name,
    packDescription: line.packDescription,
    category: INPUT_CATEGORY_LABELS[line.category] ?? line.category,
    quantity: line.quantity,
    unit: line.unit,
    unitPrice: line.unitPrice,
    gstPercentage: line.gstPercentage,
    gstConfigured: line.gstConfigured,
    taxDetail: line.gstConfigured
      ? formatGstPercent(line.gstPercentage, true, {
          cgstRatePercent: line.cgstRatePercent,
          sgstRatePercent: line.sgstRatePercent,
          igstRatePercent: line.igstRatePercent,
          supplyType: line.supplyType,
        })
      : null,
    gstAmount: line.gstAmount,
    lineTotalAmount: line.lineTotalAmount,
  }));

  return <ReadOnlyLineTable lines={rows} emptyMessage="No products in cart." />;
}
