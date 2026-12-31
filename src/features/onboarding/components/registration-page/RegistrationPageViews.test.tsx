import { describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import syncReducer from '../../../../shared/slices/syncSlice';
import { InvalidInvitationView } from './InvalidInvitationView';
import { RegistrationSubmittedCard } from './RegistrationSubmittedCard';

function renderWithSyncStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: {
      sync: syncReducer,
    },
  });
  return {
    store,
    ...render(<Provider store={store}>{ui}</Provider>),
  };
}

describe('FpcRegistrationPage extracted views', () => {
  it('renders missing-token and server-error guidance in InvalidInvitationView and handles login navigation', async () => {
    const user = userEvent.setup();
    const onBackToLogin = vi.fn();

    const { rerender, store } = renderWithSyncStore(
      <InvalidInvitationView rawToken="" errorMessage={null} onBackToLogin={onBackToLogin} />
    );

    expect(screen.getByText(/Invalid or Expired Invitation/i)).toBeInTheDocument();
    expect(screen.getByText(/No invitation token was supplied/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Return to Login/i }));
    expect(onBackToLogin).toHaveBeenCalledTimes(1);

    rerender(
      <Provider store={store}>
        <InvalidInvitationView
          rawToken="expired-tok"
          errorMessage="Invitation has already been revoked."
          onBackToLogin={onBackToLogin}
        />
      </Provider>
    );
    expect(screen.getByText(/Invitation has already been revoked\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back to Login/i }));
    expect(onBackToLogin).toHaveBeenCalledTimes(2);
  });

  it('renders submission summary details and actions in RegistrationSubmittedCard', async () => {
    const user = userEvent.setup();
    const onReviewDetails = vi.fn();
    const onBackToLogin = vi.fn();

    render(
      <RegistrationSubmittedCard
        invitation={{
          token: 'inv-123',
          companyName: 'Green Valley Producer Co.',
          nominatedAdmin: 'Manoj Kumar',
          email: 'manoj@fpc.in',
          phoneNumber: '9876543210',
          createdAt: '',
          expiresAt: '2027-01-01T00:00:00Z',
          status: 'pending',
        }}
        applicationReference="inv-123"
        onReviewDetails={onReviewDetails}
        onBackToLogin={onBackToLogin}
      />
    );

    expect(screen.getByText(/Application Submitted Successfully/i)).toBeInTheDocument();
    expect(screen.getByText('Green Valley Producer Co.')).toBeInTheDocument();
    expect(screen.getByText('inv-123')).toBeInTheDocument();
    expect(screen.getByText('Manoj Kumar')).toBeInTheDocument();
    expect(screen.getByText('manoj@fpc.in')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Review Application Details/i }));
    expect(onReviewDetails).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Return to Login/i }));
    expect(onBackToLogin).toHaveBeenCalledTimes(1);
  });
});
