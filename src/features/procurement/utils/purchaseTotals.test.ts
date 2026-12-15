import { describe, expect, it } from 'vitest';
import { computeDraftTotals, computeLineAmounts } from './purchaseTotals';

describe('purchaseTotals', () => {
  it('computes line-level GST rounding and normalized kg', () => {
    const line = computeLineAmounts({
      enteredQuantity: 2.5,
      enteredUnit: 'Quintal',
      unitRate: 2000,
      gstRatePercent: 5,
      gstRateConfigured: true,
    });
    expect(line.normalizedQuantityKg).toBe(250);
    expect(line.taxableAmount).toBe(5000);
    expect(line.gstAmount).toBe(250);
    expect(line.lineTotalAmount).toBe(5250);
  });

  it('sums rounded line totals and flags unconfigured GST', () => {
    const totals = computeDraftTotals([
      { enteredQuantity: 10, enteredUnit: 'Kg', unitRate: 25, gstRatePercent: 0, gstRateConfigured: false },
      { enteredQuantity: 1, enteredUnit: 'Quintal', unitRate: 1800, gstRatePercent: 5, gstRateConfigured: true },
    ]);
    expect(totals.subtotalAmount).toBe(2050);
    expect(totals.totalGstAmount).toBe(90);
    expect(totals.grandTotalAmount).toBe(2140);
    expect(totals.totalQuantityKg).toBe(110);
    expect(totals.hasUnconfiguredTax).toBe(true);
  });
});
