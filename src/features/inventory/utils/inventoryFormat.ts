import type { CommodityStockStatus } from '../types/inventory.types';

export function formatInventoryQuantity(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 3,
  }).format(safe);
}

export function formatInventoryDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatInventoryShortDate(
  value: string | null | undefined,
  fallback = '—'
): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(date);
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
  if (err && typeof err === 'object') {
    const maybeData = (err as { data?: { detail?: string; message?: string; title?: string } }).data;
    if (maybeData?.detail) return maybeData.detail;
    if (maybeData?.message) return maybeData.message;
    if (maybeData?.title) return maybeData.title;
    const maybeErrors = (err as { data?: { errors?: Record<string, string[]> } }).data?.errors;
    if (maybeErrors) {
      const first = Object.values(maybeErrors).flat()[0];
      if (first) return first;
    }
  }
  return fallback;
}

export function createIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
