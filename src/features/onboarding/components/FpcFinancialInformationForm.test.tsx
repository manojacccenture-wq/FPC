import { createRef } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import type { StepFormHandle } from '../types';
import { FpcFinancialInformationForm } from './FpcFinancialInformationForm';

vi.mock('../api/ifscApi', () => ({
  useLazyLookupIfscQuery: () => [vi.fn()],
}));

const getFaceValueInput = () =>
  screen.getByRole('textbox', { name: /Face value per share/i });

const getPaidUpCapitalInput = () =>
  screen.getByRole('textbox', { name: /Paid-up capital/i });

describe('FpcFinancialInformationForm face value per share default', () => {
  it('initializes faceValuePerShare to 10 in form state and input for a new registration', () => {
    const formRef = createRef<StepFormHandle<FinancialInformationFormValues>>();
    render(
      <FpcFinancialInformationForm
        ref={formRef}
        onSubmit={vi.fn()}
        onPreviousStep={vi.fn()}
      />
    );

    expect(getFaceValueInput()).toHaveValue('10');
    expect(formRef.current?.getDraftValues().faceValuePerShare).toBe('10');
  });

  it('preserves an existing saved face value per share', () => {
    const formRef = createRef<StepFormHandle<FinancialInformationFormValues>>();
    render(
      <FpcFinancialInformationForm
        ref={formRef}
        initialData={{ faceValuePerShare: '100', paidUpCapital: '600000' }}
        onSubmit={vi.fn()}
        onPreviousStep={vi.fn()}
      />
    );

    expect(getFaceValueInput()).toHaveValue('100');
    expect(formRef.current?.getDraftValues().faceValuePerShare).toBe('100');
    expect(screen.getByText(/6,000/)).toBeInTheDocument();
  });

  it('preserves user edits across rerenders and recalculates Total Equity Shares', async () => {
    const user = userEvent.setup();
    const formRef = createRef<StepFormHandle<FinancialInformationFormValues>>();
    const onSubmit = vi.fn();

    const { rerender } = render(
      <FpcFinancialInformationForm
        ref={formRef}
        initialData={{ paidUpCapital: '1000' }}
        onSubmit={onSubmit}
        onPreviousStep={vi.fn()}
      />
    );

    // Default 10 => 1000 / 10 = 100 shares
    expect(getFaceValueInput()).toHaveValue('10');
    expect(screen.getByText(/^100\b/)).toBeInTheDocument();

    // Edit face value to 50 => 1000 / 50 = 20 shares
    await user.clear(getFaceValueInput());
    await user.type(getFaceValueInput(), '50');
    expect(getFaceValueInput()).toHaveValue('50');
    expect(screen.getByText(/^20\b/)).toBeInTheDocument();

    // Rerender with fresh initialData object (simulating parent rerender)
    rerender(
      <FpcFinancialInformationForm
        ref={formRef}
        initialData={{ paidUpCapital: '1000' }}
        onSubmit={onSubmit}
        onPreviousStep={vi.fn()}
      />
    );

    expect(getFaceValueInput()).toHaveValue('50');
    expect(formRef.current?.getDraftValues().faceValuePerShare).toBe('50');
    expect(getPaidUpCapitalInput()).toHaveValue('1000');

    // Submit preserves the edited value
    await user.click(screen.getByRole('button', { name: /save and continue/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0][0].faceValuePerShare).toBe('50');
  });

  it('defaults to 10 in submission payload when not modified', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <FpcFinancialInformationForm
        onSubmit={onSubmit}
        onPreviousStep={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /save and continue/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0][0].faceValuePerShare).toBe('10');
  });
});
