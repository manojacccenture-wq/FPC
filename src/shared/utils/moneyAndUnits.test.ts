import { describe, expect, it } from 'vitest';
import { formatIndianDateTime } from './date';
import { formatIndianCurrency, formatIndianNumber, roundMoney } from './money';
import { formatQuantity, toNormalizedKg } from './units';

describe('Shared money, date & unit utilities', () => {
  it('formats Indian INR amounts and numbers with lakh/crore grouping', () => {
    expect(formatIndianCurrency(8000, { stripZeroDecimals: true })).toBe('₹8,000');
    expect(formatIndianCurrency(125450.5)).toBe('₹1,25,450.50');
    expect(formatIndianNumber(125450.25, 3)).toBe('1,25,450.25');
    expect(formatIndianNumber(Number.NaN)).toBe('0');
    expect(roundMoney(10.005)).toBe(10.01);
  });

  it('converts quintal to kg (1 qtl = 100 kg)', () => {
    expect(toNormalizedKg(2.5, 'Quintal')).toBe(250);
    expect(toNormalizedKg(45, 'Kg')).toBe(45);
    expect(formatQuantity(2.5, 'Quintal')).toBe('2.5 qtl');
    expect(formatQuantity(240, 'Kg')).toBe('240 kg');
  });

  it('formats Indian timestamps cleanly with fallbacks', () => {
    expect(formatIndianDateTime(null, { fallback: 'N/A' })).toBe('N/A');
    expect(formatIndianDateTime('not-a-date', { fallback: '-' })).toBe('-');
    const formatted = formatIndianDateTime('2026-12-30T10:30:00Z');
    expect(formatted).toContain('2026');
  });
});
