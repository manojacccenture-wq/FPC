/**
 * Indian currency formatting helpers (INR / lakh-crore grouping).
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatters = new Map<number, Intl.NumberFormat>();

/**
 * Formats numbers using Indian digit grouping (`en-IN`) without currency symbol.
 */
export function formatIndianNumber(value: number, maxFractionDigits = 3): string {
  const safe = Number.isFinite(value) ? value : 0;
  let formatter = numberFormatters.get(maxFractionDigits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: maxFractionDigits });
    numberFormatters.set(maxFractionDigits, formatter);
  }
  return formatter.format(safe);
}

export function formatIndianCurrency(value: number, options?: { stripZeroDecimals?: boolean }): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (options?.stripZeroDecimals && Number.isInteger(safe)) {
    return inrWholeFormatter.format(safe);
  }
  return inrFormatter.format(safe);
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/**
 * Validates that a positive or zero decimal value has at most `maxDecimals` fractional digits
 * without IEEE-754 floating-point multiplication errors (e.g. `1.005 * 1000 === 1004.9999999999999`).
 */
export function hasAtMostDecimals(value: string | number, maxDecimals: number): boolean {
  const raw = typeof value === 'string' ? value.trim() : Number.isFinite(value) ? String(value) : '';
  if (!raw || /[eE]/.test(raw)) return false;
  const pattern = maxDecimals <= 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${maxDecimals}})?$`);
  return pattern.test(raw);
}
