import { roundMoney } from '../../../shared/utils/money';
import { toNormalizedKg, type QuantityUnit } from '../../../shared/utils/units';

export interface LineAmountInput {
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  unitRate: number;
  gstRatePercent: number;
  gstRateConfigured?: boolean;
}

export interface LineAmountResult {
  normalizedQuantityKg: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

/**
 * Single source of truth for frontend preview calculations matching backend OQ-05 line-level rounding.
 * Authoritative totals are always recomputed server-side.
 */
export function computeLineAmounts(input: LineAmountInput): LineAmountResult {
  const qty = Number.isFinite(input.enteredQuantity) ? input.enteredQuantity : 0;
  const rate = Number.isFinite(input.unitRate) ? input.unitRate : 0;
  const gstPct = Number.isFinite(input.gstRatePercent) ? input.gstRatePercent : 0;

  const normalizedQuantityKg = toNormalizedKg(qty, input.enteredUnit);
  const taxableAmount = roundMoney(qty * rate);
  const gstAmount = roundMoney((taxableAmount * gstPct) / 100);
  const lineTotalAmount = roundMoney(taxableAmount + gstAmount);

  return { normalizedQuantityKg, taxableAmount, gstAmount, lineTotalAmount };
}

export function computeDraftTotals(lines: ReadonlyArray<LineAmountInput>) {
  let subtotalAmount = 0;
  let totalGstAmount = 0;
  let grandTotalAmount = 0;
  let totalQuantityKg = 0;
  let hasUnconfiguredTax = false;

  for (const line of lines) {
    const calc = computeLineAmounts(line);
    subtotalAmount = roundMoney(subtotalAmount + calc.taxableAmount);
    totalGstAmount = roundMoney(totalGstAmount + calc.gstAmount);
    grandTotalAmount = roundMoney(grandTotalAmount + calc.lineTotalAmount);
    totalQuantityKg += calc.normalizedQuantityKg;
    if (line.gstRateConfigured === false) hasUnconfiguredTax = true;
  }

  return {
    subtotalAmount,
    totalGstAmount,
    grandTotalAmount,
    totalQuantityKg,
    hasUnconfiguredTax,
  };
}
