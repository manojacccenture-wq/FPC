import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FarmerWizardFooter } from './FarmerWizardFooter';

const renderFooter = (overrides: Partial<React.ComponentProps<typeof FarmerWizardFooter>> = {}) =>
  render(
    <FarmerWizardFooter
      currentStep={3}
      onBack={vi.fn()}
      onNext={vi.fn()}
      isNextLoading={false}
      onSaveDraft={vi.fn()}
      {...overrides}
    />
  );

describe('FarmerWizardFooter', () => {
  it('renders Back and Save as Draft on the Review step, with no second submit action', () => {
    renderFooter();

    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save as draft/i })).toBeInTheDocument();

    // The only final submission action lives in the Review & Submit card.
    expect(screen.queryByRole('button', { name: /submit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save and continue/i })).not.toBeInTheDocument();
  });

  it('never renders a submission control for an approved farmer', () => {
    renderFooter({ isApproved: true });

    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save as draft/i })).not.toBeInTheDocument();
  });

  it('keeps Save and Continue on steps 1 and 2', () => {
    const { rerender } = renderFooter({ currentStep: 1, onSaveDraft: undefined });

    expect(screen.getByRole('button', { name: /save and continue/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save as draft/i })).not.toBeInTheDocument();

    rerender(
      <FarmerWizardFooter
        currentStep={2}
        onBack={vi.fn()}
        onNext={vi.fn()}
        isNextLoading={false}
        onSaveDraft={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /save and continue/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save as draft/i })).not.toBeInTheDocument();
  });

  it('saves the draft without submitting it', async () => {
    const onSaveDraft = vi.fn();
    const onNext = vi.fn();
    renderFooter({ onSaveDraft, onNext });

    await userEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    expect(onSaveDraft).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
  });
});
