import { formatDateToDMY } from '../../../shared/utils/date';
import { computeLineTaxBreakdown, roundTaxAmount } from '../../../shared/utils/tax';
import type {
  CartItemState,
  CartPricingLine,
  CartTotals,
  PurchaseOrderStatus,
} from '../types/supplierProcurement.types';
import { isDemoModeActive } from '../../home-tour/demo/demoMode';

export function roundAmount(value: number): number {
  return roundTaxAmount(value);
}

export function roundQuantity(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 1000) / 1000;
}

export interface LineAmountTaxOptions {
  gstConfigured?: boolean;
  cgstRatePercent?: number;
  sgstRatePercent?: number;
  igstRatePercent?: number;
  supplyType?: 'IntraState' | 'InterState';
}

export function computeLineAmounts(
  quantity: number,
  unitPrice: number,
  gstPercentage: number,
  options?: LineAmountTaxOptions
): {
  taxableAmount: number;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
} {
  const safeGst = Number.isFinite(gstPercentage) ? gstPercentage : 0;
  const hasExplicitComponents =
    options?.cgstRatePercent !== undefined ||
    options?.sgstRatePercent !== undefined ||
    options?.igstRatePercent !== undefined;

  const cgstRate = hasExplicitComponents
    ? (options?.cgstRatePercent ?? 0)
    : safeGst / 2;
  const sgstRate = hasExplicitComponents
    ? (options?.sgstRatePercent ?? 0)
    : safeGst / 2;
  const igstRate = hasExplicitComponents
    ? (options?.igstRatePercent ?? 0)
    : safeGst;

  const result = computeLineTaxBreakdown({
    quantity,
    unitPrice,
    cgstRatePercent: cgstRate,
    sgstRatePercent: sgstRate,
    igstRatePercent: igstRate,
    supplyType: options?.supplyType ?? 'InterState',
    taxConfigured: options?.gstConfigured ?? true,
  });
  return {
    taxableAmount: result.taxableAmount,
    cgstRatePercent: result.cgstRatePercent,
    cgstAmount: result.cgstAmount,
    sgstRatePercent: result.sgstRatePercent,
    sgstAmount: result.sgstAmount,
    igstRatePercent: result.igstRatePercent,
    igstAmount: result.igstAmount,
    gstAmount: result.totalGstAmount,
    lineTotalAmount: result.lineTotalAmount,
  };
}

export function computeCartTotals(items: ReadonlyArray<CartItemState>): CartTotals {
  const lines: CartPricingLine[] = items.map((item) => {
    const amounts = computeLineAmounts(item.quantity, item.unitPrice, item.gstPercentage, {
      gstConfigured: item.gstConfigured,
      cgstRatePercent: item.cgstRatePercent,
      sgstRatePercent: item.sgstRatePercent,
      igstRatePercent: item.igstRatePercent,
      supplyType: item.supplyType,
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
      ...amounts,
    };
  });

  const subtotalAmount = roundAmount(lines.reduce((sum, line) => sum + line.taxableAmount, 0));
  const totalGstAmount = roundAmount(lines.reduce((sum, line) => sum + line.gstAmount, 0));
  const grandTotalAmount = roundAmount(subtotalAmount + totalGstAmount);
  const totalUnits = roundQuantity(lines.reduce((sum, line) => sum + line.quantity, 0));

  return {
    lines,
    totalItems: lines.length,
    totalUnits,
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
  };
}

export function formatUnitQuantity(quantity: number, unit: string): string {
  const safe = Number.isFinite(quantity) ? quantity : 0;
  return `${safe.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${unit}`;
}

export function formatGstPercent(
  gstPercentage: number,
  configured = true,
  options?: {
    cgstRatePercent?: number;
    sgstRatePercent?: number;
    igstRatePercent?: number;
    supplyType?: 'IntraState' | 'InterState';
  }
): string {
  if (!configured) return 'GST not configured';
  const safe = Number.isFinite(gstPercentage) ? gstPercentage : 0;
  if (options?.supplyType === 'InterState' && options.igstRatePercent !== undefined) {
    if (
      options.igstRatePercent === 0 &&
      (options.cgstRatePercent ?? 0) === 0 &&
      (options.sgstRatePercent ?? 0) === 0
    ) {
      return 'GST 0% (Exempt)';
    }
    return `IGST ${options.igstRatePercent}%`;
  }
  if (
    options?.supplyType === 'IntraState' &&
    (options.cgstRatePercent !== undefined || options.sgstRatePercent !== undefined)
  ) {
    const cgst = options.cgstRatePercent ?? 0;
    const sgst = options.sgstRatePercent ?? 0;
    if (cgst === 0 && sgst === 0 && (options.igstRatePercent ?? 0) === 0) {
      return 'GST 0% (Exempt)';
    }
    return `CGST ${cgst}% + SGST ${sgst}%`;
  }
  return `GST ${safe}%`;
}

export function purchaseOrderStatusLabel(status: PurchaseOrderStatus | string): string {
  switch (status) {
    case 'PendingDelivery':
      return 'Pending Delivery';
    case 'PartiallyReceived':
      return 'Partially Received';
    case 'Received':
      return 'Received';
    case 'Cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function purchaseOrderStatusCode(status: PurchaseOrderStatus | string): string {
  switch (status) {
    case 'PendingDelivery':
      return 'pending delivery';
    case 'PartiallyReceived':
      return 'partially received';
    case 'Received':
      return 'received';
    case 'Cancelled':
      return 'cancelled';
    default:
      return status.toLowerCase();
  }
}

export function displayIsoDate(value?: string | null): string {
  if (!value) return '—';
  const formatted = formatDateToDMY(value);
  return formatted || value;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + days);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isoToDmy(isoDate?: string | null): string {
  if (!isoDate) return '';
  return formatDateToDMY(isoDate) || isoDate;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const IDEMPOTENCY_STORAGE_PREFIX = 'sp_idem:v1:';

export function buildStablePayloadFingerprint(value: unknown): string {
  return JSON.stringify(value);
}

export function getOrCreateScopedIdempotencyKey(
  scope: string,
  fingerprint: string
): string {
  if (isDemoModeActive() || typeof window === 'undefined') {
    return createIdempotencyKey();
  }
  const storageKey = `${IDEMPOTENCY_STORAGE_PREFIX}${scope}`;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { fingerprint?: string; key?: string } | null;
      if (parsed && parsed.fingerprint === fingerprint && typeof parsed.key === 'string' && parsed.key.length > 0) {
        return parsed.key;
      }
    }
    const nextKey = createIdempotencyKey();
    window.sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key: nextKey }));
    return nextKey;
  } catch {
    return createIdempotencyKey();
  }
}

export function clearScopedIdempotencyKey(scope: string): void {
  if (isDemoModeActive() || typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(`${IDEMPOTENCY_STORAGE_PREFIX}${scope}`);
  } catch {
    // Ignore storage errors
  }
}

export function extractApiErrorMessage(error: unknown, fallback: string): string {
  const candidate = error as {
    data?: { message?: string; detail?: string; title?: string; errors?: Record<string, string[]> };
    message?: string;
  };
  const fieldErrors = candidate?.data?.errors;
  if (fieldErrors) {
    const first = Object.values(fieldErrors).flat()[0];
    if (first) return first;
  }
  return (
    candidate?.data?.message ||
    candidate?.data?.detail ||
    candidate?.data?.title ||
    candidate?.message ||
    fallback
  );
}
