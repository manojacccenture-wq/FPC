import { normalizeApiError } from '../../../shared/forms/apiErrors';
import { formatIndianDateTime } from '../../../shared/utils/date';
import { formatIndianNumber } from '../../../shared/utils/money';
import type { CommodityStockStatus } from '../types/inventory.types';

export function formatInventoryQuantity(value: number): string {
  return formatIndianNumber(value, 3);
}

export function formatInventoryDateTime(value: string): string {
  return formatIndianDateTime(value, { includeYear: true, includeTime: true, fallback: '—' });
}

export function formatInventoryShortDate(
  value: string | null | undefined,
  fallback = '—'
): string {
  return formatIndianDateTime(value, { includeYear: false, includeTime: false, fallback });
}

export function formatStoreTypeLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Store';
  return trimmed.replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function inventoryStatusLabel(
  status: CommodityStockStatus | 'Active' | 'Inactive' | string
): string {
  if (status === 'InStock') return 'In stock';
  if (status === 'OutOfStock') return 'Out of stock';
  if (status === 'LowStock') return 'Low stock';
  return status;
}

export function inventoryStatusClass(status: string): string {
  if (status === 'LowStock') return 'is-low';
  if (status === 'OutOfStock' || status === 'Inactive') return 'is-inactive';
  return 'is-active';
}

export type InventoryStatusBadgeVariant = 'success' | 'warning' | 'danger' | 'neutral';

export function inventoryStatusBadgeVariant(status: string): InventoryStatusBadgeVariant {
  if (status === 'LowStock' || status === 'ReorderNotConfigured') return 'warning';
  if (status === 'OutOfStock') return 'danger';
  if (status === 'Inactive') return 'neutral';
  return 'success';
}

export function inventoryMovementTone(type: string): string {
  if (type === 'StockIn') return 'inventory-movement-in';
  if (type === 'StockOut') return 'inventory-movement-out';
  return 'inventory-movement-transfer';
}

export function inventoryItemTypeLabel(type: string): string {
  return type === 'FarmerProduct' ? 'Farmer product' : 'Commodity';
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object' || !('data' in err)) {
    return fallback;
  }
  const data = (err as { data?: unknown }).data;
  if (!data || typeof data !== 'object') {
    return fallback;
  }
  const normalized = normalizeApiError(err);
  if (normalized.fieldErrors) {
    const firstFieldMsg = Object.values(normalized.fieldErrors).flat()[0];
    if (firstFieldMsg) return firstFieldMsg;
  }
  return normalized.detail || normalized.title || normalized.message || fallback;
}

export function createIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
