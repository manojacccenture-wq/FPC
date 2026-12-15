import { describe, expect, it } from 'vitest';
import {
  computeSalesLineAmounts,
  computeSalesOrderTotals,
  normalizeSellingRate,
} from './salesTotals';

describe('salesTotals (OD-05 rate normalization & BQ-12 GST)', () => {
  it('normalizes KG rate to Quintal and Quintal rate to KG accurately', () => {
    expect(normalizeSellingRate(30, 'Kg', 'Kg')).toBe(30);
    expect(normalizeSellingRate(30, 'Kg', 'Quintal')).toBe(3000);
    expect(normalizeSellingRate(3000, 'Quintal', 'Kg')).toBe(30);
  });

  it('computes line amounts with KG/Quintal conversion and GST', () => {
    const kgLine = computeSalesLineAmounts({
      baseSellingRate: 30,
      baseUnit: 'Kg',
      enteredQuantity: 120,
      enteredUnit: 'Kg',
      gstRatePercent: 0,
      gstRateConfigured: true,
    });
    expect(kgLine.baseQuantityKg).toBe(120);
    expect(kgLine.taxableAmount).toBe(3600);
    expect(kgLine.gstAmount).toBe(0);
    expect(kgLine.lineTotalAmount).toBe(3600);

    const qtlLine = computeSalesLineAmounts({
      baseSellingRate: 30,
      baseUnit: 'Kg',
      enteredQuantity: 1.5,
      enteredUnit: 'Quintal',
      gstRatePercent: 5,
      gstRateConfigured: true,
    });
    expect(qtlLine.baseQuantityKg).toBe(150);
    expect(qtlLine.normalizedUnitRate).toBe(3000);
    expect(qtlLine.taxableAmount).toBe(4500);
    expect(qtlLine.gstAmount).toBe(225);
    expect(qtlLine.lineTotalAmount).toBe(4725);
  });

  it('aggregates order totals and flags unconfigured GST', () => {
    const totals = computeSalesOrderTotals([
      {
        baseSellingRate: 30,
        baseUnit: 'Kg',
        enteredQuantity: 120,
        enteredUnit: 'Kg',
        gstRatePercent: 0,
        gstRateConfigured: false,
      },
      {
        baseSellingRate: 35,
        baseUnit: 'Kg',
        enteredQuantity: 40,
        enteredUnit: 'Kg',
        gstRatePercent: 0,
        gstRateConfigured: true,
      },
    ]);

    expect(totals.subtotalAmount).toBe(5000);
    expect(totals.totalGstAmount).toBe(0);
    expect(totals.grandTotalAmount).toBe(5000);
    expect(totals.totalQuantityKg).toBe(160);
    expect(totals.hasUnconfiguredTax).toBe(true);
  });
});
