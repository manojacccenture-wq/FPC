import { describe, expect, it } from 'vitest';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import {
  buildFinancialInitialValues,
  calculateEquityShares,
  composeBranchAddress,
  enrichFinancialSubmissionValues,
  isAutoReplaceable,
  normalizeIfsc,
} from './financialFormUtils';

describe('financialFormUtils', () => {
  describe('calculateEquityShares', () => {
    it('divides paid-up capital by face value using floor division and ignores currency formatting', () => {
      expect(calculateEquityShares('₹6,00,000', '₹100')).toBe(6000);
      expect(calculateEquityShares('105', '10')).toBe(10);
      expect(calculateEquityShares('1000.50', '10')).toBe(100);
    });

    it('returns 0 when paid-up capital or face value is empty, zero, or non-numeric', () => {
      expect(calculateEquityShares('', '10')).toBe(0);
      expect(calculateEquityShares('1000', '0')).toBe(0);
      expect(calculateEquityShares('0', '10')).toBe(0);
      expect(calculateEquityShares('abc', '10')).toBe(0);
    });
  });

  describe('IFSC string helpers', () => {
    it('normalizes IFSC codes cleanly', () => {
      expect(normalizeIfsc('  sbin0001234  ')).toBe('SBIN0001234');
      expect(normalizeIfsc(undefined)).toBe('');
    });

    it('allows auto-replace only when blank or still holding previously auto-filled value', () => {
      expect(isAutoReplaceable('', 'OLD')).toBe(true);
      expect(isAutoReplaceable('  ', undefined)).toBe(true);
      expect(isAutoReplaceable('MAIN BRANCH', 'MAIN BRANCH')).toBe(true);
      expect(isAutoReplaceable('USER EDITED', 'MAIN BRANCH')).toBe(false);
    });

    it('composes branch address without duplicating branch prefix', () => {
      expect(composeBranchAddress('Kalinga Nagar', 'Plot 1, Jajpur, Odisha - 755026')).toBe(
        'Kalinga Nagar, Plot 1, Jajpur, Odisha - 755026'
      );
      expect(
        composeBranchAddress('Kalinga Nagar', 'Kalinga Nagar, Plot 1, Jajpur, Odisha - 755026')
      ).toBe('Kalinga Nagar, Plot 1, Jajpur, Odisha - 755026');
      expect(composeBranchAddress('Kalinga Nagar', '   ')).toBe('');
    });
  });

  describe('buildFinancialInitialValues & enrichFinancialSubmissionValues', () => {
    it('applies editable defaults while normalizing legacy bankAddress and turnover fields', () => {
      const editable = buildFinancialInitialValues(null, false);
      expect(editable.faceValuePerShare).toBe('10');
      expect(editable.shareholders).toBe('10');
      expect(editable.bankAccounts).toHaveLength(1);
      expect(editable.bankAccounts[0].accountType).toBe('Savings');
      expect(editable.bankAccounts[0].bankAddress).toBe('');

      const readOnly = buildFinancialInitialValues(null, true);
      expect(readOnly.bankAccounts).toEqual([]);
    });

    it('normalizes decimal turnover strings and syncs legacy annualTurnover & financialYear on submission', () => {
      const input: FinancialInformationFormValues = {
        authorizedCapital: '1000000',
        paidUpCapital: '600000',
        faceValuePerShare: '10',
        annualTurnover: '',
        financialYear: '',
        turnoverHistory: [
          {
            id: 'fy-1',
            financialYear: '2024-25',
            startDate: '2024-04-01',
            endDate: '2025-03-31',
            turnover: '₹ 4,50,000.75 ',
          },
          {
            id: 'fy-2',
            financialYear: '2023-24',
            startDate: '2023-04-01',
            endDate: '2024-03-31',
            turnover: '250000',
          },
        ],
        shareholders: '15',
        totalEquitySharesAllotted: '60000',
        bankAccounts: [
          {
            id: 'bank-1',
            bankName: 'State Bank of India',
            accountNumber: '12345678901',
            ifscCode: 'SBIN0001234',
            branchName: 'Jajpur',
            bankAddress: '',
            accountType: 'Current',
          },
        ],
        otherIncomeSources: [],
      };

      const enriched = enrichFinancialSubmissionValues(input);
      expect(enriched.turnoverHistory?.[0].turnover).toBe('450000.75');
      expect(enriched.annualTurnover).toBe('450000.75');
      expect(enriched.financialYear).toBe('2024-25');
    });
  });
});
