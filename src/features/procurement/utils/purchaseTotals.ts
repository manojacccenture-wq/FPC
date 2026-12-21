import type { PurchaseVoucherTaxPreviewLineDto } from '../types/procurement.types';

/**
 * Formats a backend-calculated GST component breakdown for display.
 * Frontend must never calculate GST independently — always pass backend values.
 */
export function formatTaxBreakdownLabel(
  line: Pick<
    PurchaseVoucherTaxPreviewLineDto,
    'gstRateConfigured' | 'cgstRatePercent' | 'sgstRatePercent' | 'igstRatePercent' | 'igstAmount'
  >
): string {
  if (!line.gstRateConfigured) return '0% (unconfigured)';
  if (line.igstAmount > 0 || line.igstRatePercent > 0) {
    return `IGST ${line.igstRatePercent}%`;
  }
  return `CGST ${line.cgstRatePercent}% + SGST ${line.sgstRatePercent}%`;
}
