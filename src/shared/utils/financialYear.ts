/**
 * Centralized Indian Financial Year utilities (April 1 to March 31).
 *
 * In India, a financial year runs from 1st April of year Y to 31st March of year Y+1.
 * Example: FY 2025–26 runs from 2025-04-01 to 2026-03-31.
 */

export const INDIAN_FINANCIAL_YEAR_CONVENTION = {
  startMonth: 4, // April (1-indexed)
  startDay: 1,
  endMonth: 3,   // March (1-indexed)
  endDay: 31,
} as const;

export const DEFAULT_PAST_FINANCIAL_YEARS = 15;
export const RECOMMENDED_COMPLETED_TURNOVER_YEARS = 5;

export interface FinancialYearItem {
  key: string;       // e.g. "2025-26"
  label: string;     // e.g. "FY 2025–26"
  startYear: number; // 2025
  endYear: number;   // 2026
  startDate: string; // "2025-04-01"
  endDate: string;   // "2026-03-31"
  isCurrent: boolean;
}

export interface FinancialYearDateRange {
  startDate: string; // ISO YYYY-MM-DD
  endDate: string;   // ISO YYYY-MM-DD
}

export interface FinancialYearOptionsParams {
  pastYears?: number;
  includeCurrent?: boolean;
  futureYears?: number;
  order?: 'desc' | 'asc';
  refDate?: Date;
}

const FY_KEY_PATTERN = /^(\d{4})-(\d{2})$/;
const TURNOVER_NUMERIC_PATTERN = /^\d+(\.\d{1,2})?$/;

function buildIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns the start year of the current Indian financial year based on reference date (default: now).
 * If current month is April or later (month index >= 3), start year is current year; otherwise current year - 1.
 */
export function getCurrentFinancialYearStart(refDate: Date = new Date()): number {
  const month = refDate.getMonth(); // 0-indexed: 0 = Jan, 3 = Apr, 11 = Dec
  const year = refDate.getFullYear();
  return month >= INDIAN_FINANCIAL_YEAR_CONVENTION.startMonth - 1 ? year : year - 1;
}

/**
 * Formats a start year into Indian FY notation.
 * e.g. 2025 -> "2025-26", or with prefix: "FY 2025–26"
 */
export function formatFinancialYear(startYear: number, includePrefix = false): string {
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  const dash = includePrefix ? '–' : '-';
  const text = `${startYear}${dash}${endYearShort}`;
  return includePrefix ? `FY ${text}` : text;
}

/**
 * Parses and strictly validates an Indian financial year range key ("YYYY-YY").
 * Accepts only consecutive years (handles century rollover like "1999-00" and "2099-00").
 */
export function parseFinancialYearKey(
  rawKey: string | null | undefined
): { startYear: number; endYear: number } | null {
  if (!rawKey) return null;
  const trimmed = rawKey.trim().replace(/^FY\s+/i, '').replace(/–/g, '-');
  const match = FY_KEY_PATTERN.exec(trimmed);
  if (!match) return null;

  const startYear = Number(match[1]);
  const endYearTwoDigits = Number(match[2]);
  if (!Number.isInteger(startYear) || startYear < 1900 || startYear > 9998) return null;

  const expectedEndTwoDigits = (startYear + 1) % 100;
  if (endYearTwoDigits !== expectedEndTwoDigits) return null;

  return { startYear, endYear: startYear + 1 };
}

/**
 * Derives canonical Indian financial-year ISO start/end dates (April 1 to March 31).
 */
export function getFinancialYearDateRange(
  fyKey: string | null | undefined
): FinancialYearDateRange | null {
  const parsed = parseFinancialYearKey(fyKey);
  if (!parsed) return null;
  return {
    startDate: buildIsoDate(
      parsed.startYear,
      INDIAN_FINANCIAL_YEAR_CONVENTION.startMonth,
      INDIAN_FINANCIAL_YEAR_CONVENTION.startDay
    ),
    endDate: buildIsoDate(
      parsed.endYear,
      INDIAN_FINANCIAL_YEAR_CONVENTION.endMonth,
      INDIAN_FINANCIAL_YEAR_CONVENTION.endDay
    ),
  };
}

/**
 * Formats an ISO YYYY-MM-DD date string to DD-MM-YYYY for display in read-only fields.
 */
export function formatIsoDateDisplay(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function buildFinancialYearItem(startYear: number, currentStart: number): FinancialYearItem {
  const key = formatFinancialYear(startYear, false);
  return {
    key,
    label: formatFinancialYear(startYear, true),
    startYear,
    endYear: startYear + 1,
    startDate: buildIsoDate(
      startYear,
      INDIAN_FINANCIAL_YEAR_CONVENTION.startMonth,
      INDIAN_FINANCIAL_YEAR_CONVENTION.startDay
    ),
    endDate: buildIsoDate(
      startYear + 1,
      INDIAN_FINANCIAL_YEAR_CONVENTION.endMonth,
      INDIAN_FINANCIAL_YEAR_CONVENTION.endDay
    ),
    isCurrent: startYear === currentStart,
  };
}

/**
 * Generates dynamic financial-year options (default: current FY + 15 previous FYs, newest first).
 */
export function getFinancialYearOptions({
  pastYears = DEFAULT_PAST_FINANCIAL_YEARS,
  includeCurrent = true,
  futureYears = 0,
  order = 'desc',
  refDate = new Date(),
}: FinancialYearOptionsParams = {}): FinancialYearItem[] {
  const currentStart = getCurrentFinancialYearStart(refDate);
  const oldest = currentStart - Math.max(0, pastYears);
  const newest = includeCurrent
    ? currentStart + Math.max(0, futureYears)
    : currentStart - 1;

  const items: FinancialYearItem[] = [];
  for (let y = oldest; y <= newest; y += 1) {
    items.push(buildFinancialYearItem(y, currentStart));
  }
  return order === 'desc' ? items.reverse() : items;
}

/**
 * Generates the last N completed financial years in strict chronological order (oldest to newest).
 */
export function getLastCompletedFinancialYears(
  count = RECOMMENDED_COMPLETED_TURNOVER_YEARS,
  refDate: Date = new Date()
): FinancialYearItem[] {
  const currentStart = getCurrentFinancialYearStart(refDate);
  const mostRecentCompleted = currentStart - 1;
  const oldest = mostRecentCompleted - count + 1;

  const result: FinancialYearItem[] = [];
  for (let y = oldest; y <= mostRecentCompleted; y += 1) {
    result.push(buildFinancialYearItem(y, currentStart));
  }
  return result;
}

/**
 * Strips INR currency symbols, commas, and surrounding whitespace from a turnover string
 * so legacy values like "₹15,00,000" normalize cleanly to "1500000".
 * Non-numeric invalid strings are preserved so validation can report them.
 */
export function normalizeTurnoverInput(raw: string | null | undefined): string {
  if (raw == null) return '';
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  const stripped = trimmed.replace(/[₹,\s]/g, '');
  return TURNOVER_NUMERIC_PATTERN.test(stripped) ? stripped : trimmed;
}

/**
 * Validates an optional INR turnover value (blank allowed, 0 allowed, up to 2 decimal places).
 */
export function isValidTurnoverAmount(raw: string | null | undefined): boolean {
  if (raw == null) return true;
  const trimmed = raw.trim();
  if (trimmed === '') return true;
  const stripped = trimmed.replace(/[₹,\s]/g, '');
  if (!TURNOVER_NUMERIC_PATTERN.test(stripped)) return false;
  const num = Number(stripped);
  return Number.isFinite(num) && num >= 0;
}

/**
 * Picks the chronologically latest turnover record by parsed financial year startYear.
 */
export function getLatestTurnoverRecord<T extends { financialYear: string }>(
  records: ReadonlyArray<T> | null | undefined
): T | undefined {
  if (!records || records.length === 0) return undefined;

  let best: T | undefined;
  let bestYear = -Infinity;
  for (const record of records) {
    const parsed = parseFinancialYearKey(record.financialYear);
    if (!parsed) continue;
    if (parsed.startYear >= bestYear) {
      bestYear = parsed.startYear;
      best = record;
    }
  }
  return best ?? records[records.length - 1];
}

/**
 * Creates default turnover records for the last N completed financial years (used by pre-fill helper).
 */
export function getDefaultTurnoverHistory(
  count = RECOMMENDED_COMPLETED_TURNOVER_YEARS,
  refDate: Date = new Date()
): Array<{ financialYear: string; startDate: string; endDate: string; turnover: string }> {
  return getLastCompletedFinancialYears(count, refDate).map((fy) => ({
    financialYear: fy.key,
    startDate: fy.startDate,
    endDate: fy.endDate,
    turnover: '',
  }));
}
