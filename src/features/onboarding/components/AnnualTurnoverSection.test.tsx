import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  financialInformationSchema,
  type FinancialInformationFormValues,
} from '../schemas/financialInformation.schema';
import { AnnualTurnoverSection } from './AnnualTurnoverSection';

function TestHarness(props: {
  initialHistory?: FinancialInformationFormValues['turnoverHistory'];
  isReadOnly?: boolean;
}) {
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useForm<FinancialInformationFormValues>({
    resolver: zodResolver(financialInformationSchema),
    mode: 'onChange',
    defaultValues: {
      authorizedCapital: '100000',
      paidUpCapital: '50000',
      faceValuePerShare: '10',
      shareholders: '10',
      totalEquitySharesAllotted: '5000',
      turnoverHistory: props.initialHistory ?? [],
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
    },
  });

  return (
    <AnnualTurnoverSection
      control={control}
      register={register}
      setValue={setValue}
      errors={errors}
      isReadOnly={props.isReadOnly}
    />
  );
}

describe('AnnualTurnoverSection', () => {
  it('starts empty, adds and removes dynamic financial-year rows with read-only auto-calculated dates', async () => {
    render(<TestHarness />);

    expect(screen.getByText('No financial-year turnover records added yet.')).toBeInTheDocument();
    expect(screen.getByText(/0 of 5 recommended completed years added/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Financial Year/i }));

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /start date/i })).toHaveAttribute('readonly');
      expect(screen.getByRole('textbox', { name: /end date/i })).toHaveAttribute('readonly');
    });

    // Remove the added row
    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    await waitFor(() => {
      expect(screen.getByText('No financial-year turnover records added yet.')).toBeInTheDocument();
    });
  });

  it('pre-fills last 5 completed financial years without duplicating already-added rows', async () => {
    render(<TestHarness />);

    fireEvent.click(screen.getByRole('button', { name: /Pre-fill last 5 completed FYs/i }));
    await waitFor(() => {
      expect(screen.getByText(/5 of 5 recommended completed years added/i)).toBeInTheDocument();
    });
    expect(screen.getAllByRole('textbox', { name: /start date/i })).toHaveLength(5);
    expect(
      screen.queryByRole('button', { name: /Pre-fill last 5 completed FYs/i })
    ).not.toBeInTheDocument();
  });

  it('preserves historical financial year outside the 15-year dropdown and disables duplicate selection', () => {
    render(
      <TestHarness
        initialHistory={[
          {
            id: 'fy-old',
            financialYear: '2005-06',
            startDate: '2005-04-01',
            endDate: '2006-03-31',
            turnover: '250000',
          },
          {
            id: 'fy-2025-26',
            financialYear: '2025-26',
            startDate: '2025-04-01',
            endDate: '2026-03-31',
            turnover: '0',
          },
        ]}
      />
    );

    expect(screen.getByDisplayValue('01-04-2005')).toBeInTheDocument();
    expect(screen.getByDisplayValue('31-03-2006')).toBeInTheDocument();
    expect(screen.getByDisplayValue('250000')).toBeInTheDocument();
    expect(screen.getByDisplayValue('01-04-2025')).toBeInTheDocument();
    expect(screen.getByDisplayValue('31-03-2026')).toBeInTheDocument();

    // Open row 0 FY selector and verify FY 2025–26 is disabled (duplicate prevention)
    const fySelectButtons = screen.getAllByRole('button', { expanded: false });
    fireEvent.click(fySelectButtons.find((b) => b.id === 'fpc-turnover-fy-0')!);
    expect(screen.getByRole('option', { name: /FY 2025–26/i })).toBeDisabled();
  });
});
