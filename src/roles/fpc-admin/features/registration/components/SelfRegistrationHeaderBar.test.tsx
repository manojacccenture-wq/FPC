import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SelfRegistrationHeaderBar } from './SelfRegistrationHeaderBar';

describe('SelfRegistrationHeaderBar', () => {
  it('renders FPC title, Back to Dashboard action, and Save & Exit button state', async () => {
    const user = userEvent.setup();
    const onBackToDashboard = vi.fn();
    const onSaveAndReturn = vi.fn();

    const { rerender } = render(
      <SelfRegistrationHeaderBar
        fpcTitle="Kalinganagar FPC Ltd."
        isSavingDraft={false}
        onBackToDashboard={onBackToDashboard}
        onSaveAndReturn={onSaveAndReturn}
      />
    );

    expect(screen.getByText('Kalinganagar FPC Ltd.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back to Dashboard/i }));
    expect(onBackToDashboard).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Save & Exit/i }));
    expect(onSaveAndReturn).toHaveBeenCalledTimes(1);

    rerender(
      <SelfRegistrationHeaderBar
        fpcTitle="Kalinganagar FPC Ltd."
        isSavingDraft={true}
        onBackToDashboard={onBackToDashboard}
        onSaveAndReturn={onSaveAndReturn}
      />
    );

    const savingBtn = screen.getByRole('button', { name: /Saving Draft\.\.\./i });
    expect(savingBtn).toBeDisabled();
  });
});
