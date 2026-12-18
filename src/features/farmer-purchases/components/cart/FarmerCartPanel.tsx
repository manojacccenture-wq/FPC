import { CartPanel } from '../../../../shared/components';
import type { FarmerCartTotals } from '../../utils/farmerPurchase.utils';
import type { FarmerCartItemState } from '../../types/farmerPurchase.types';
import { formatGstPercent } from '../../../supplier-procurement/utils/supplierProcurement.utils';

export interface FarmerCartPanelProps {
  items: ReadonlyArray<FarmerCartItemState>;
  totals: FarmerCartTotals;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onCheckout: () => void;
}

export function FarmerCartPanel({
  items,
  totals,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  onCheckout,
}: FarmerCartPanelProps) {
  const lines = totals.lines.map((line) => {
    const item = items.find((entry) => entry.productId === line.productId);
    return {
      productId: line.productId,
      name: line.name,
      packDescription: line.packDescription,
      unit: line.unit,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      gstPercentage: line.gstPercentage,
      gstConfigured: line.gstConfigured,
      gstLabel: formatGstPercent(line.gstPercentage, line.gstConfigured, {
        cgstRatePercent: line.cgstRatePercent,
        sgstRatePercent: line.sgstRatePercent,
        igstRatePercent: line.igstRatePercent,
        supplyType: line.supplyType,
      }),
      lineTotalAmount: line.lineTotalAmount,
      availableQuantity: item?.availableQuantity ?? 0,
    };
  });

  return (
    <CartPanel
      lines={lines}
      totals={{
        totalItems: totals.totalItems,
        totalUnits: totals.totalUnits,
        subtotalAmount: totals.subtotalAmount,
        totalGstAmount: totals.totalGstAmount,
        grandTotalAmount: totals.grandTotalAmount,
      }}
      onIncrement={onIncrement}
      onDecrement={onDecrement}
      onRemove={onRemove}
      onClear={onClear}
      onCheckout={onCheckout}
    />
  );
}
