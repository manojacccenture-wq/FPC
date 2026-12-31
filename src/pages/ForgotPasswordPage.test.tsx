import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import syncReducer from '../shared/slices/syncSlice';

const mockForgotPassword = vi.fn();

vi.mock('../features/auth/api/authApi', () => ({
  useForgotPasswordMutation: () => [mockForgotPassword, { isLoading: false }],
}));

import { ForgotPasswordPage } from './ForgotPasswordPage';

function renderForgotPassword() {
  const store = configureStore({
    reducer: { sync: syncReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    </Provider>
  );
}

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates email before calling forgotPassword mutation', async () => {
    const user = userEvent.setup();
    renderForgotPassword();

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    });
    expect(mockForgotPassword).not.toHaveBeenCalled();
  });

  it('shows confirmation message after successful submission', async () => {
    mockForgotPassword.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const user = userEvent.setup();
    renderForgotPassword();

    await user.type(screen.getByLabelText(/email address/i), 'admin@fpc.in');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(mockForgotPassword).toHaveBeenCalledWith({ email: 'admin@fpc.in' });
      expect(screen.getByText(/admin@fpc\.in/i)).toBeInTheDocument();
    });
  });

  it('surfaces API error alert when request fails', async () => {
    mockForgotPassword.mockReturnValue({
      unwrap: () => Promise.reject({ status: 500, data: { message: 'Service temporarily down' } }),
    });
    const user = userEvent.setup();
    renderForgotPassword();

    await user.type(screen.getByLabelText(/email address/i), 'admin@fpc.in');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(screen.getByText(/service temporarily down/i)).toBeInTheDocument();
    });
  });
});
