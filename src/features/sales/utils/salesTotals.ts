import { roundMoney } from '../../../shared/utils/money';
import { toNormalizedKg, type QuantityUnit } from '../../../shared/utils/units';

/**
 * Normalizes a SKU selling rate to the entered order unit (OD-05).
 * 1 Quintal = 100 KG.
 */
export function normalizeSellingRate(
  baseRate: number,
  baseUnit: QuantityUnit,
  enteredUnit: QuantityUnit
): number {
  if (!Number.isFinite(baseRate)) return 0;
  if (baseUnit === enteredUnit) return Math.round(baseRate * 10000) / 10000;
  const converted =
    baseUnit === 'Kg' && enteredUnit === 'Quintal' ? baseRate * 100 : baseRate / 100;
  return Math.round(converted * 10000) / 10000;
}

export interface SalesLineCalcInput {
  baseSellingRate: number;
  baseUnit: QuantityUnit;
  enteredQuantity: number;
  enteredUnit: QuantityUnit;
  gstRatePercent: number;
  gstRateConfigured?: boolean;
}

export interface SalesLineCalcResult {
  normalizedUnitRate: number;
  baseQuantityKg: number;
  taxableAmount: number;
  gstAmount: number;
  lineTotalAmount: number;
}

export function computeSalesLineAmounts(input: SalesLineCalcInput): SalesLineCalcResult {
  const qty = Number.isFinite(input.enteredQuantity) ? input.enteredQuantity : 0;
  const gstPct = Number.isFinite(input.gstRatePercent) ? input.gstRatePercent : 0;
  const normalizedUnitRate = normalizeSellingRate(
    input.baseSellingRate,
    input.baseUnit,
    input.enteredUnit
  );
  const baseQuantityKg = toNormalizedKg(qty, input.enteredUnit);
  const taxableAmount = roundMoney(qty * normalizedUnitRate);
  const gstAmount = roundMoney((taxableAmount * gstPct) / 100);
  const lineTotalAmount = roundMoney(taxableAmount + gstAmount);

  return {
    normalizedUnitRate,
    baseQuantityKg,
    taxableAmount,
    gstAmount,
    lineTotalAmount,
  };
}

export function computeSalesOrderTotals(lines: ReadonlyArray<SalesLineCalcInput>) {
  let subtotalAmount = 0;
  let totalGstAmount = 0;
  let grandTotalAmount = 0;
  let totalQuantityKg = 0;
  let hasUnconfiguredTax = false;

  for (const line of lines) {
    const calc = computeSalesLineAmounts(line);
    subtotalAmount = roundMoney(subtotalAmount + calc.taxableAmount);
    totalGstAmount = roundMoney(totalGstAmount + calc.gstAmount);
    grandTotalAmount = roundMoney(grandTotalAmount + calc.lineTotalAmount);
    totalQuantityKg += calc.baseQuantityKg;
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
