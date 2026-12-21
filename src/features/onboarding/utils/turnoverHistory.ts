import {
  getFinancialYearDateRange,
  getLatestTurnoverRecord,
  normalizeTurnoverInput,
  parseFinancialYearKey,
} from '../../../shared/utils/financialYear';
import type { FpcFinancialInformationFormData, FpcTurnoverRecord } from '../types';

export interface NormalizedTurnoverRow {
  id: string;
  financialYear: string;
  startDate: string;
  endDate: string;
  turnover: string;
}

/**
 * Normalizes saved turnover history (multi-year array or legacy single-year fields)
 * without discarding any historical financial year outside the last 5 completed FYs.
 */
export function normalizeSavedTurnoverHistory(
  step3?: Partial<FpcFinancialInformationFormData> | null
): { rows: NormalizedTurnoverRow[]; latest: NormalizedTurnoverRow | undefined } {
  const seen = new Set<string>();
  const rows: NormalizedTurnoverRow[] = [];

  const pushRow = (record: Partial<FpcTurnoverRecord>, fallbackId: string) => {
    const parsed = parseFinancialYearKey(record.financialYear);
    if (!parsed) return;
    const key = `${parsed.startYear}-${String((parsed.startYear + 1) % 100).padStart(2, '0')}`;
    if (seen.has(key)) return;
    seen.add(key);

    const bounds = getFinancialYearDateRange(key);
    rows.push({
      id: record.id || fallbackId,
      financialYear: key,
      startDate: record.startDate?.trim() || bounds?.startDate || '',
      endDate: record.endDate?.trim() || bounds?.endDate || '',
      turnover: normalizeTurnoverInput(record.turnover),
    });
  };

  if (Array.isArray(step3?.turnoverHistory) && step3.turnoverHistory.length > 0) {
    step3.turnoverHistory.forEach((item, index) => {
      if (item?.financialYear) {
        pushRow(item, `fy-${item.financialYear}-${index}`);
      }
    });
  } else if (step3?.financialYear) {
    pushRow(
      { financialYear: step3.financialYear, turnover: step3.annualTurnover },
      `fy-${step3.financialYear}`
    );
  }

  rows.sort((a, b) => {
    const yearA = parseFinancialYearKey(a.financialYear)?.startYear ?? 0;
    const yearB = parseFinancialYearKey(b.financialYear)?.startYear ?? 0;
    return yearB - yearA;
  });

  return { rows, latest: getLatestTurnoverRecord(rows) };
}
