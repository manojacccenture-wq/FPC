import { describe, expect, it } from 'vitest';
import {
  formatFinancialYear,
  formatIsoDateDisplay,
  getCurrentFinancialYearStart,
  getFinancialYearDateRange,
  getFinancialYearOptions,
  getLastCompletedFinancialYears,
  getLatestTurnoverRecord,
  isValidTurnoverAmount,
  normalizeTurnoverInput,
  parseFinancialYearKey,
} from './financialYear';
import { normalizeSavedTurnoverHistory } from '../../features/onboarding/utils/turnoverHistory';
import { financialInformationSchema } from '../../features/onboarding/schemas/financialInformation.schema';

describe('financialYear utilities', () => {
  it('computes Indian FY start year across Jan-Mar vs Apr-Dec boundaries', () => {
    expect(getCurrentFinancialYearStart(new Date('2026-03-31'))).toBe(2025);
    expect(getCurrentFinancialYearStart(new Date('2026-04-01'))).toBe(2026);
    expect(getCurrentFinancialYearStart(new Date('2026-12-19'))).toBe(2026);
  });

  it('parses and validates range keys including century rollover and rejects non-consecutive years', () => {
    expect(parseFinancialYearKey('2025-26')).toEqual({ startYear: 2025, endYear: 2026 });
    expect(parseFinancialYearKey('FY 2025–26')).toEqual({ startYear: 2025, endYear: 2026 });
    expect(parseFinancialYearKey('1999-00')).toEqual({ startYear: 1999, endYear: 2000 });
    expect(parseFinancialYearKey('2025-27')).toBeNull();
    expect(parseFinancialYearKey('invalid')).toBeNull();
    expect(formatFinancialYear(2025, true)).toBe('FY 2025–26');
  });

  it('derives exact April 1 to March 31 ISO dates and DD-MM-YYYY display values', () => {
    expect(getFinancialYearDateRange('2025-26')).toEqual({
      startDate: '2025-04-01',
      endDate: '2026-03-31',
    });
    expect(getFinancialYearDateRange('2026-27')).toEqual({
      startDate: '2026-04-01',
      endDate: '2027-03-31',
    });
    expect(formatIsoDateDisplay('2025-04-01')).toBe('01-04-2025');
    expect(formatIsoDateDisplay('2026-03-31')).toBe('31-03-2026');
  });

  it('generates 15 previous financial years plus current financial year (16 options)', () => {
    const options = getFinancialYearOptions({
      pastYears: 15,
      includeCurrent: true,
      order: 'desc',
      refDate: new Date('2026-12-19'),
    });
    expect(options).toHaveLength(16);
    expect(options[0].key).toBe('2026-27');
    expect(options[0].isCurrent).toBe(true);
    expect(options[15].key).toBe('2011-12');
    expect(getLastCompletedFinancialYears(5, new Date('2026-12-19')).map((x) => x.key)).toEqual([
      '2021-22',
      '2022-23',
      '2023-24',
      '2024-25',
      '2025-26',
    ]);
  });

  it('normalizes INR formatted turnover strings and validates blank, zero, decimal, and invalid inputs', () => {
    expect(normalizeTurnoverInput('₹15,00,000')).toBe('1500000');
    expect(normalizeTurnoverInput('0')).toBe('0');
    expect(normalizeTurnoverInput('')).toBe('');
    expect(normalizeTurnoverInput('12500.50')).toBe('12500.50');
    expect(isValidTurnoverAmount('')).toBe(true);
    expect(isValidTurnoverAmount('0')).toBe(true);
    expect(isValidTurnoverAmount('₹15,00,000')).toBe(true);
    expect(isValidTurnoverAmount('-500')).toBe(false);
    expect(isValidTurnoverAmount('abc')).toBe(false);
    expect(isValidTurnoverAmount('10.123')).toBe(false);
  });

  it('preserves historical years outside last 5 completed and migrates legacy single-field records', () => {
    const migrated = normalizeSavedTurnoverHistory({
      financialYear: '2025-26',
      annualTurnover: '₹15,00,000',
    });
    expect(migrated.rows).toEqual([
      {
        id: 'fy-2025-26',
        financialYear: '2025-26',
        startDate: '2025-04-01',
        endDate: '2026-03-31',
        turnover: '1500000',
      },
    ]);
    expect(migrated.latest?.financialYear).toBe('2025-26');

    const historical = normalizeSavedTurnoverHistory({
      turnoverHistory: [
        { financialYear: '2016-17', turnover: '500000' },
        { financialYear: '2026-27', turnover: '0' },
        { financialYear: '2025-26', turnover: '' },
      ],
    });
    expect(historical.rows.map((r) => r.financialYear)).toEqual(['2026-27', '2025-26', '2016-17']);
    expect(getLatestTurnoverRecord(historical.rows)?.financialYear).toBe('2026-27');
  });

  it('enforces duplicate FY, date bounds, and numeric rules in Zod schema', () => {
    const base = {
      authorizedCapital: '100000',
      paidUpCapital: '50000',
      faceValuePerShare: '10',
      shareholders: '10',
      totalEquitySharesAllotted: '5000',
      bankAccounts: [
        {
          id: 'bank-1',
          bankName: 'HDFC Bank',
          accountNumber: '123456789012',
          ifscCode: 'HDFC0001234',
          branchName: 'Main',
          bankAddress: 'City',
          accountType: 'Current',
        },
      ],
      otherIncomeSources: [],
    };

    expect(
      financialInformationSchema.safeParse({
        ...base,
        turnoverHistory: [],
      }).success
    ).toBe(true);

    expect(
      financialInformationSchema.safeParse({
        ...base,
        turnoverHistory: [
          { financialYear: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', turnover: '0' },
          { financialYear: '2024-25', startDate: '2024-04-01', endDate: '2025-03-31', turnover: '' },
        ],
      }).success
    ).toBe(true);

    const dup = financialInformationSchema.safeParse({
      ...base,
      turnoverHistory: [
        { financialYear: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', turnover: '100' },
        { financialYear: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', turnover: '200' },
      ],
    });
    expect(dup.success).toBe(false);

    const badDate = financialInformationSchema.safeParse({
      ...base,
      turnoverHistory: [
        { financialYear: '2025-26', startDate: '2025-04-01', endDate: '2025-03-31', turnover: '100' },
      ],
    });
    expect(badDate.success).toBe(false);
  });
});
