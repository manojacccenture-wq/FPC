/**
 * Quantity unit conversion helpers (1 quintal = 100 kg).
 * Matches backend enum Fpc.Domain.Enums.QuantityUnit ('Kg' | 'Quintal').
 */

export type QuantityUnit = 'Kg' | 'Quintal';

export const KG_PER_QUINTAL = 100;

export function toNormalizedKg(quantity: number, unit: QuantityUnit): number {
  const safe = Number.isFinite(quantity) ? quantity : 0;
  return unit === 'Quintal' ? safe * KG_PER_QUINTAL : safe;
}

export function formatQuantity(quantity: number, unit: QuantityUnit): string {
  const label = unit === 'Quintal' ? 'qtl' : 'kg';
  const safe = Number.isFinite(quantity) ? quantity : 0;
  return `${safe.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${label}`;
}

export function formatRateUnit(unit: QuantityUnit): string {
  return unit === 'Quintal' ? 'qtl' : 'kg';
}
