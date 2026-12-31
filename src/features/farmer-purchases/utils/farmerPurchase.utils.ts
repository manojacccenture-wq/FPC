import {
  buildStablePayloadFingerprint,
  clearScopedIdempotencyKey,
  createIdempotencyKey,
  displayIsoDate,
  extractApiErrorMessage,
  formatUnitQuantity,
  getOrCreateScopedIdempotencyKey,
  getTodayIso,
} from '../../supplier-procurement/utils/supplierProcurement.utils';
import { computeInclusiveLineTaxBreakdown, roundTaxAmount } from '../../../shared/utils/tax';
import { formatIndianNumber } from '../../../shared/utils/money';
import type { FarmerCartItemState } from '../types/farmerPurchase.types';

export interface FarmerCartPricingLine {
  productId: string;
  name: string;
  category: string;
  packDescription: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured: boolean;
  supplyType: 'IntraState' | 'InterState';
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

export interface FarmerCartTotals {
  lines: FarmerCartPricingLine[];
  totalItems: number;
  totalUnits: number;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
}

export function computeInclusiveCartTotals(
  items: ReadonlyArray<FarmerCartItemState>
): FarmerCartTotals {
  const lines: FarmerCartPricingLine[] = items.map((item) => {
    const computed = computeInclusiveLineTaxBreakdown({
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      cgstRatePercent: item.cgstRatePercent,
      sgstRatePercent: item.sgstRatePercent,
      igstRatePercent: item.igstRatePercent,
      supplyType: item.supplyType,
      taxConfigured: item.gstConfigured,
    });
    return {
      productId: item.productId,
      name: item.name,
      category: item.category,
      packDescription: item.packDescription,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      gstPercentage: item.gstPercentage,
      gstConfigured: item.gstConfigured,
      supplyType: item.supplyType,
      cgstRatePercent: item.cgstRatePercent,
      sgstRatePercent: item.sgstRatePercent,
      igstRatePercent: item.igstRatePercent,
      cgstAmount: computed.cgstAmount,
      sgstAmount: computed.sgstAmount,
      igstAmount: computed.igstAmount,
      taxableAmount: computed.taxableAmount,
      gstAmount: computed.totalGstAmount,
      lineTotalAmount: computed.lineTotalAmount,
    };
  });

  const subtotalAmount = roundTaxAmount(lines.reduce((sum, line) => sum + line.taxableAmount, 0));
  const totalGstAmount = roundTaxAmount(lines.reduce((sum, line) => sum + line.gstAmount, 0));
  const grandTotalAmount = roundTaxAmount(subtotalAmount + totalGstAmount);
  const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
  return {
    lines,
    totalItems: lines.length,
    totalUnits,
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
  };
}

export function formatFarmerSalePaymentMethod(method?: string | null): string {
  switch (method) {
    case 'FarmerWallet':
      return 'Farmer Wallet';
    case 'Cash':
      return 'Cash';
    case 'Upi':
      return 'UPI';
    default:
      return method || '—';
  }
}

export function farmerSaleStatusLabel(status?: string | null): string {
  switch (status) {
    case 'Issued':
      return 'Issued';
    case 'PartiallyCancelled':
      return 'Partially Cancelled';
    case 'Cancelled':
      return 'Cancelled';
    case 'PendingRefund':
      return 'Pending Refund';
    case 'RefundCompleted':
      return 'Refund Completed';
    case 'NotApplicable':
      return 'Not Applicable';
    case 'WalletCredited':
      return 'Wallet Credited';
    case 'PartiallyWalletCredited':
      return 'Partially Wallet Credited';
    case 'Refunded':
      return 'Refunded';
    case 'PartiallyRefunded':
      return 'Partially Refunded';
    case 'RefundPending':
      return 'Refund Pending';
    case 'Recorded':
      return 'Recorded';
    default:
      return status || '—';
  }
}

export function farmerSaleStatusCode(status?: string | null): string {
  return (status || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

export function farmerBatchSummary(
  allocations: ReadonlyArray<{ batchNumber: string; allocatedQuantity: number; expiryDate?: string | null }>
): string {
  if (allocations.length === 0) return 'Single batch';
  return allocations
    .map(
      (allocation) =>
        `${allocation.batchNumber} · ${formatIndianNumber(allocation.allocatedQuantity, 3)}${allocation.expiryDate ? ` (Exp ${displayIsoDate(allocation.expiryDate)})` : ''}`
    )
    .join(' + ');
}

export function buildFarmerPurchaseFingerprint(value: unknown): string {
  return buildStablePayloadFingerprint(value);
}

export function getOrCreateFarmerPurchaseIdempotencyKey(scope: string, fingerprint: string): string {
  return getOrCreateScopedIdempotencyKey(`farmer-sale:${scope}`, fingerprint);
}

export function clearFarmerPurchaseIdempotencyKey(scope: string): void {
  clearScopedIdempotencyKey(`farmer-sale:${scope}`);
}

export {
  createIdempotencyKey,
  displayIsoDate,
  extractApiErrorMessage,
  formatUnitQuantity,
  getTodayIso,
};
