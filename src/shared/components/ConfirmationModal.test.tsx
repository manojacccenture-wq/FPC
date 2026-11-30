import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmationModal } from './ConfirmationModal';

describe('ConfirmationModal', () => {
  it('enforces explicit checkbox acknowledgement before confirming cash collection', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmationModal
        isOpen
        onClose={onClose}
        onConfirm={onConfirm}
        title="Confirm Cash Payment Receipt"
        description="Confirm that Rs. 5,000 has been physically collected before approving shareholder membership."
        confirmLabel="Confirm & Approve"
        confirmCheckboxLabel="I confirm that physical cash has been received."
        remarksLabel="Verification Remarks"
      />
    );

    const confirmBtn = screen.getByRole('button', { name: /Confirm & Approve/i });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByLabelText(/I confirm that physical cash has been received/i));
    expect(confirmBtn).toBeEnabled();

    await user.type(screen.getByLabelText(/Verification Remarks/i), 'Cash verified at desk');
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledWith('Cash verified at desk');
  });

  it('requires mandatory deletion remarks when remarksRequired and remarksMinLength are set', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <ConfirmationModal
        isOpen
        onClose={vi.fn()}
        onConfirm={onConfirm}
        title="Delete Approved Farmer"
        variant="destructive"
        confirmLabel="Delete Farmer"
        remarksLabel="Deletion Reason"
        remarksRequired
        remarksMinLength={10}
      />
    );

    await user.click(screen.getByRole('button', { name: /Delete Farmer/i }));
    expect(screen.getByText(/Deletion Reason is required/i)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Deletion Reason/i), 'Short');
    await user.click(screen.getByRole('button', { name: /Delete Farmer/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/Deletion Reason/i));
    await user.type(screen.getByLabelText(/Deletion Reason/i), 'Duplicate entry created by mistake');
    await user.click(screen.getByRole('button', { name: /Delete Farmer/i }));
    expect(onConfirm).toHaveBeenCalledWith('Duplicate entry created by mistake');
  });
});
