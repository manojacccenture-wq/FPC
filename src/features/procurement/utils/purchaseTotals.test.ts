import { describe, expect, it } from 'vitest';
import { hasAtMostDecimals } from '../../../shared/utils/money';
import { purchaseLineSchema } from '../schemas/producePurchase.schema';
import { formatTaxBreakdownLabel } from './purchaseTotals';

describe('procurement validation & tax display helpers', () => {
  it('validates decimal precision without IEEE-754 float errors', () => {
    expect(hasAtMostDecimals('1.005', 3)).toBe(true);
    expect(hasAtMostDecimals('1.13', 3)).toBe(true);
    expect(hasAtMostDecimals('1.0055', 4)).toBe(true);
    expect(hasAtMostDecimals(1.005, 3)).toBe(true);
    expect(hasAtMostDecimals('1.1234', 3)).toBe(false);
    expect(hasAtMostDecimals('10.12345', 4)).toBe(false);
    expect(hasAtMostDecimals('1e-5', 3)).toBe(false);
    expect(hasAtMostDecimals('-1.5', 3)).toBe(false);
  });

  it('enforces purchaseLineSchema quantity and rate bounds', () => {
    const valid = purchaseLineSchema.safeParse({
      commodityId: '11111111-1111-4111-8111-111111111111',
      storeId: '22222222-2222-4222-8222-222222222222',
      enteredQuantity: 1.005,
      enteredUnit: 'Kg',
      unitRate: 25.1255,
    });
    expect(valid.success).toBe(true);

    const badQty = purchaseLineSchema.safeParse({
      commodityId: '11111111-1111-4111-8111-111111111111',
      storeId: '22222222-2222-4222-8222-222222222222',
      enteredQuantity: 1.1234,
      enteredUnit: 'Kg',
      unitRate: 25,
    });
    expect(badQty.success).toBe(false);
  });

  it('formats backend tax breakdown labels without computing GST', () => {
    expect(
      formatTaxBreakdownLabel({
        gstRateConfigured: true,
        cgstRatePercent: 2.5,
        sgstRatePercent: 2.5,
        igstRatePercent: 0,
        igstAmount: 0,
      })
    ).toBe('CGST 2.5% + SGST 2.5%');

    expect(
      formatTaxBreakdownLabel({
        gstRateConfigured: true,
        cgstRatePercent: 0,
        sgstRatePercent: 0,
        igstRatePercent: 5,
        igstAmount: 5.02,
      })
    ).toBe('IGST 5%');

    expect(
      formatTaxBreakdownLabel({
        gstRateConfigured: false,
        cgstRatePercent: 0,
        sgstRatePercent: 0,
        igstRatePercent: 0,
        igstAmount: 0,
      })
    ).toBe('0% (unconfigured)');
  });
});
