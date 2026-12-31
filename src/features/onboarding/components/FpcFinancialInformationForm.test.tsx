import { createRef } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FinancialInformationFormValues } from '../schemas/financialInformation.schema';
import type { StepFormHandle } from '../types';
import { FpcFinancialInformationForm } from './FpcFinancialInformationForm';

const mockLookupIfscTrigger = vi.fn();

vi.mock('../api/ifscApi', () => ({
  useLazyLookupIfscQuery: () => [mockLookupIfscTrigger],
}));

beforeEach(() => {
  mockLookupIfscTrigger.mockReset();
});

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

describe('FpcFinancialInformationForm sections, IFSC lookup, and read-only mode', () => {
  it('auto-fills bank details on valid IFSC blur without overwriting manually edited branchName', async () => {
    const user = userEvent.setup();
    mockLookupIfscTrigger.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          ifsc: 'SBIN0001234',
          bank: 'State Bank of India',
          branch: 'Kalinga Nagar',
          address: 'Plot 5, Jajpur, Odisha',
        }),
    });

    const formRef = createRef<StepFormHandle<FinancialInformationFormValues>>();
    render(
      <FpcFinancialInformationForm
        ref={formRef}
        onSubmit={vi.fn()}
        onPreviousStep={vi.fn()}
      />
    );

    const branchInput = screen.getByRole('textbox', { name: /Branch name/i });
    const ifscInput = screen.getByRole('textbox', { name: /IFSC code/i });
    const bankAddressInput = screen.getByRole('textbox', { name: /Bank address/i });

    await user.type(branchInput, 'Custom Manual Branch');
    await user.type(ifscInput, 'SBIN0001234');
    await user.tab();

    await waitFor(() => {
      expect(mockLookupIfscTrigger).toHaveBeenCalledWith('SBIN0001234');
      expect(screen.getByText(/Details fetched/i)).toBeInTheDocument();
    });

    // Empty bankName and bankAddress are filled, while manual branchName is preserved
    expect(screen.getAllByText('State Bank of India').length).toBeGreaterThanOrEqual(2);
    expect(bankAddressInput).toHaveValue('Kalinga Nagar, Plot 5, Jajpur, Odisha');
    expect(branchInput).toHaveValue('Custom Manual Branch');
    expect(formRef.current?.getDraftValues().bankAccounts[0]).toMatchObject({
      bankName: 'State Bank of India',
      branchName: 'Custom Manual Branch',
      bankAddress: 'Kalinga Nagar, Plot 5, Jajpur, Odisha',
    });
  });

  it('supports adding and removing bank accounts and other income sources', async () => {
    const user = userEvent.setup();
    render(<FpcFinancialInformationForm onSubmit={vi.fn()} onPreviousStep={vi.fn()} />);

    // Bank accounts start with 1 row; adding a second displays Delete buttons
    expect(screen.queryByText(/Bank Account #1/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add Bank Account/i }));
    expect(screen.getByText('Bank Account #1')).toBeInTheDocument();
    expect(screen.getByText('Bank Account #2')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    await user.click(deleteButtons[1]);
    expect(screen.queryByText('Bank Account #2')).not.toBeInTheDocument();

    // Other income sources start empty; add then delete removes the card
    expect(screen.getByText(/No other sources of income added yet\./i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add Income Source/i }));
    expect(screen.getByText('Income Source #1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Delete$/i }));
    expect(screen.getByText(/No other sources of income added yet\./i)).toBeInTheDocument();
  });

  it('renders read-only mode without add/submit controls and supports step navigation', async () => {
    const user = userEvent.setup();
    const onPreviousStep = vi.fn();
    const onNextStep = vi.fn();

    render(
      <FpcFinancialInformationForm
        isReadOnly
        initialData={{}}
        onSubmit={vi.fn()}
        onPreviousStep={onPreviousStep}
        onNextStep={onNextStep}
      />
    );

    expect(screen.getByText(/No bank accounts recorded\./i)).toBeInTheDocument();
    expect(screen.getByText(/No other sources of income recorded\./i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Bank Account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save and Continue/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Previous Step/i }));
    await user.click(screen.getByRole('button', { name: /Next: Board of Directors/i }));
    expect(onPreviousStep).toHaveBeenCalledTimes(1);
    expect(onNextStep).toHaveBeenCalledTimes(1);
  });
});
