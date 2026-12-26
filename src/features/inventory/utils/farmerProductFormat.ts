import { INPUT_CATEGORY_LABELS } from '../../supplier-procurement/constants/catalogueCategories';
import type { InputProductCategory } from '../../supplier-procurement/types/supplierProcurement.types';
import type {
  FarmerProductDatePreset,
  FarmerProductStockStatus,
  InventoryFarmerProductRowDto,
  InventoryUnitTotalDto,
} from '../types/inventory.types';
import { formatInventoryQuantity } from './inventoryFormat';

function toIstDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function shiftDate(isoDate: string, daysDelta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysDelta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function resolveDatePresetRange(preset: FarmerProductDatePreset): {
  dateFrom: string;
  dateTo: string;
} {
  if (preset === 'all' || preset === 'custom') {
    return { dateFrom: '', dateTo: '' };
  }
  const today = toIstDateString();
  if (preset === 'today') {
    return { dateFrom: today, dateTo: today };
  }
  if (preset === 'last7') {
    return { dateFrom: shiftDate(today, -6), dateTo: today };
  }
  if (preset === 'last30') {
    return { dateFrom: shiftDate(today, -29), dateTo: today };
  }
  // Indian Financial Year: 01 April to today.
  const [year, month] = today.split('-').map(Number);
  const fyStartYear = month >= 4 ? year : year - 1;
  return { dateFrom: `${fyStartYear}-04-01`, dateTo: today };
}

export function formatUnitDisplay(unit: string, quantity: number): string {
  const norm = unit.trim().toLowerCase();
  if (norm === 'bag' || norm === 'bags') {
    return quantity === 1 ? 'bag' : 'bags';
  }
  if (norm === 'unit' || norm === 'units') {
    return quantity === 1 ? 'unit' : 'units';
  }
  if (norm === 'kit' || norm === 'kits') {
    return quantity === 1 ? 'kit' : 'kits';
  }
  if (norm === 'pack' || norm === 'packs') {
    return quantity === 1 ? 'pack' : 'packs';
  }
  if (norm === 'litre' || norm === 'litres' || norm === 'l') {
    return 'L';
  }
  return unit;
}

/**
 * DEC-03: Display primary (largest) unit in KPI card with "+N more units"
 * and full breakdown tooltip. Never sums incompatible units together.
 */
export function formatPrimaryMovementKpi(totals: ReadonlyArray<InventoryUnitTotalDto>): {
  primaryText: string;
  extraCount: number;
  tooltip: string;
} {
  if (!totals || totals.length === 0) {
    return { primaryText: '0', extraCount: 0, tooltip: 'No movements in selected period' };
  }
  const primary = totals[0];
  const primaryText = `${formatInventoryQuantity(primary.quantity)} ${formatUnitDisplay(primary.unit, primary.quantity)}`;
  const tooltip = totals
    .map((entry) => `${formatInventoryQuantity(entry.quantity)} ${formatUnitDisplay(entry.unit, entry.quantity)}`)
    .join(' · ');
  return {
    primaryText,
    extraCount: Math.max(0, totals.length - 1),
    tooltip,
  };
}

export function farmerProductCategoryLabel(category: string): string {
  return INPUT_CATEGORY_LABELS[category as InputProductCategory] ?? category;
}

export function farmerProductStatusLabel(status: FarmerProductStockStatus): string {
  if (status === 'OutOfStock') return 'Out of stock';
  if (status === 'LowStock') return 'Low stock';
  if (status === 'Inactive') return 'Inactive';
  return 'Active';
}

export function farmerProductStatusClass(status: FarmerProductStockStatus): string {
  if (status === 'OutOfStock' || status === 'Inactive') return 'is-inactive';
  if (status === 'LowStock') return 'is-low';
  return 'is-active';
}

export function costBasisLabel(basis: InventoryFarmerProductRowDto['costBasis']): string {
  switch (basis) {
    case 'BatchCost':
      return 'Weighted batch cost (excl. GST)';
    case 'BatchPlusManualRate':
      return 'Batch cost + manual rate fallback';
    case 'PartialBatchCost':
      return 'Partial batch cost (some stock unvalued)';
    case 'ManualRate':
      return 'Manual valuation rate';
    case 'ZeroStock':
      return 'No stock on hand';
    default:
      return 'Not configured';
  }
}

export function formatSupplierDisplay(name: string | null, count: number): string {
  if (!name) return '—';
  if (count > 1) return `${name} +${count - 1}`;
  return name;
}
