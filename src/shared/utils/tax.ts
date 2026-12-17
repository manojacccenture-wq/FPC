export type SupplyType = 'IntraState' | 'InterState';

export interface LineTaxInput {
  quantity: number;
  unitPrice: number;
  cgstRatePercent: number;
  sgstRatePercent: number;
  igstRatePercent: number;
  supplyType: SupplyType;
  taxConfigured?: boolean;
}

export interface LineTaxResult {
  taxableAmount: number;
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  totalGstAmount: number;
  lineTotalAmount: number;
}

export function roundTaxAmount(value: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round(safe * 100) / 100;
}

export function computeLineTaxBreakdown(input: LineTaxInput): LineTaxResult {
  const qty = Number.isFinite(input.quantity) ? input.quantity : 0;
  const price = Number.isFinite(input.unitPrice) ? input.unitPrice : 0;
  const taxableAmount = roundTaxAmount(qty * price);

  if (input.taxConfigured === false) {
    return {
      taxableAmount,
      cgstRatePercent: 0,
      cgstAmount: 0,
      sgstRatePercent: 0,
      sgstAmount: 0,
      igstRatePercent: 0,
      igstAmount: 0,
      totalGstAmount: 0,
      lineTotalAmount: taxableAmount,
    };
  }

  let cgstRatePercent = 0;
  let cgstAmount = 0;
  let sgstRatePercent = 0;
  let sgstAmount = 0;
  let igstRatePercent = 0;
  let igstAmount = 0;

  if (input.supplyType === 'IntraState') {
    cgstRatePercent = roundTaxAmount(input.cgstRatePercent);
    sgstRatePercent = roundTaxAmount(input.sgstRatePercent);
    cgstAmount = roundTaxAmount((taxableAmount * cgstRatePercent) / 100);
    sgstAmount = roundTaxAmount((taxableAmount * sgstRatePercent) / 100);
  } else {
    igstRatePercent = roundTaxAmount(input.igstRatePercent);
    igstAmount = roundTaxAmount((taxableAmount * igstRatePercent) / 100);
  }

  const totalGstAmount = roundTaxAmount(cgstAmount + sgstAmount + igstAmount);
  const lineTotalAmount = roundTaxAmount(taxableAmount + totalGstAmount);

  return {
    taxableAmount,
    cgstRatePercent,
    cgstAmount,
    sgstRatePercent,
    sgstAmount,
    igstRatePercent,
    igstAmount,
    totalGstAmount,
    lineTotalAmount,
  };
}

export function formatGstComponentSummary(
  cgstRatePercent: number,
  sgstRatePercent: number,
  igstRatePercent: number,
  configured = true
): string {
  if (!configured) return 'GST not configured';
  const intra = roundTaxAmount(cgstRatePercent + sgstRatePercent);
  return `CGST ${cgstRatePercent}% + SGST ${sgstRatePercent}% (${intra}%) | IGST ${igstRatePercent}%`;
}
