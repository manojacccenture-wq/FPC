import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { store } from '../../../app/store';
import { OnboardingStepper } from './OnboardingStepper';
import { FpcFinalReviewForm } from './FpcFinalReviewForm';
import { ValidationErrorSummary } from './ValidationErrorSummary';
import { FpcBasicDetailsForm } from './FpcBasicDetailsForm';
import type { FpcInvitation } from '../types';

const invitation: FpcInvitation = {
  token: 'token-123',
  companyName: '',
  nominatedAdmin: 'Admin',
  email: '',
  phoneNumber: '',
  createdAt: '',
  expiresAt: '',
  status: 'pending',
};

describe('Onboarding wizard navigation & validation UX', () => {
  it('allows clicking every step in OnboardingStepper while distinguishing completed vs incomplete steps', async () => {
    const user = userEvent.setup();
    const onStepClick = vi.fn();

    render(
      <OnboardingStepper
        currentStep={5}
        stepStatuses={{
          1: 'completed',
          2: 'incomplete',
          3: 'incomplete',
          4: 'incomplete',
          5: 'incomplete',
          6: 'incomplete',
          7: 'incomplete',
          8: 'incomplete',
        }}
        onStepClick={onStepClick}
      />
    );

    expect(screen.getByText(/1\/7 SECTIONS COMPLETE/i)).toBeInTheDocument();

    const step8Btn = screen.getByRole('button', { name: /FINAL REVIEW/i });
    const step2Btn = screen.getByRole('button', { name: /LEGAL & REGISTRATION/i });
    const step1Btn = screen.getByRole('button', { name: /BASIC DETAILS/i });

    expect(step8Btn).not.toBeDisabled();
    expect(step2Btn).not.toBeDisabled();
    expect(step1Btn).toHaveAttribute('title', expect.stringContaining('(Completed)'));
    expect(step2Btn).toHaveAttribute('title', expect.stringContaining('(Incomplete'));

    await user.click(step8Btn);
    expect(onStepClick).toHaveBeenCalledWith(8);
  });

  it('does not block Save and Continue on Step 1 when required fields are empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<FpcBasicDetailsForm invitation={invitation} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('renders live readiness counts and section completion badges on Step 8 Final Review', () => {
    render(
      <Provider store={store}>
        <FpcFinalReviewForm
          stepStatuses={{
            1: 'completed',
            2: 'completed',
            3: 'incomplete',
            4: 'incomplete',
            5: 'incomplete',
            6: 'incomplete',
            7: 'incomplete',
            8: 'incomplete',
          }}
          errorsByStep={{
            3: [{ step: 3, stepTitle: 'Financial Information', field: 'authorizedCapital', selector: '#fpc-auth-capital', message: 'Required' }],
          }}
          onEditStep={vi.fn()}
          onPreviousStep={vi.fn()}
          onSubmit={vi.fn()}
        />
      </Provider>
    );

    expect(screen.getByText(/Onboarding Readiness • 29%/i)).toBeInTheDocument();
    expect(screen.getByText(/2 of 7 registration sections verified/i)).toBeInTheDocument();
    expect(screen.getAllByText('Completed')).toHaveLength(2);
    expect(screen.getByText('Incomplete • 1 issue')).toBeInTheDocument();
  });

  it('allows jumping directly to any error in ValidationErrorSummary', async () => {
    const user = userEvent.setup();
    const onSelectError = vi.fn();
    const firstErr = {
      step: 1,
      stepTitle: 'Basic Details',
      field: 'legalName',
      selector: '#fpc-legal-name',
      message: 'FPC legal name is required',
    };
    const secondErr = {
      step: 6,
      stepTitle: 'Address & Location',
      field: 'latitude',
      selector: '#fpc-latitude',
      message: 'Latitude is required',
    };

    render(
      <ValidationErrorSummary
        errors={[firstErr, secondErr]}
        activeError={firstErr}
        onSelectError={onSelectError}
        onDismiss={vi.fn()}
      />
    );

    expect(screen.getByText(/Complete 2 required items across 2 steps/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Latitude is required/i }));
    expect(onSelectError).toHaveBeenCalledWith(secondErr);
  });
});
