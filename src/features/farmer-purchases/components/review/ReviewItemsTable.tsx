import { ReadOnlyLineTable, type ReadOnlyLineRow } from '../../../../shared/components';
import { INPUT_CATEGORY_LABELS } from '../../../supplier-procurement/constants/catalogueCategories';
import type { FarmerPurchaseQuoteLineDto } from '../../types/farmerPurchase.types';
import { displayIsoDate } from '../../utils/farmerPurchase.utils';

export interface ReviewItemsTableProps {
  lines: ReadonlyArray<FarmerPurchaseQuoteLineDto>;
}

export function ReviewItemsTable({ lines }: ReviewItemsTableProps) {
  const rows: ReadOnlyLineRow[] = lines.map((line) => ({
    id: line.inputProductId,
    productName: line.name,
    packDescription: line.packDescription,
    category:
      INPUT_CATEGORY_LABELS[line.category as keyof typeof INPUT_CATEGORY_LABELS] ?? line.category,
    quantity: line.requestedQuantity,
    unit: line.unit,
    unitPrice: line.inclusiveUnitPrice,
    gstPercentage: line.gstRatePercent,
    gstConfigured: line.gstConfigured,
    taxDetail: line.gstConfigured
      ? line.supplyType === 'InterState'
        ? `IGST ${line.igstRatePercent}% (incl.)`
        : `CGST ${line.cgstRatePercent}% + SGST ${line.sgstRatePercent}% (incl.)`
      : 'GST not configured',
    gstAmount: line.gstAmount,
    lineTotalAmount: line.lineTotalAmount,
    lineStatus: line.isAvailable ? 'Available' : 'Insufficient stock',
    meta: `Requested ${line.requestedQuantity} ${line.unit} · Available ${line.availableStoreQuantity} ${line.unit} · GST-inclusive price`,
    batchSummary: `FEFO split: ${line.batchAllocations
      .map(
        (allocation) =>
          `${allocation.batchNumber} · ${allocation.allocatedQuantity} ${line.unit}${
            allocation.expiryDate ? ` (Exp ${displayIsoDate(allocation.expiryDate)})` : ''
          }`
      )
      .join(' + ') || 'No eligible batch'}`,
  }));

  return (
    <ReadOnlyLineTable
      lines={rows}
      showLineStatus
      showBatchSummary
      emptyMessage="No products to issue."
    />
  );
}
