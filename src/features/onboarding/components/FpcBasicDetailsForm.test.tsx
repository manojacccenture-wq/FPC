import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FpcBasicDetailsForm } from './FpcBasicDetailsForm';
import type { FpcBasicDetailsFormData, FpcInvitation } from '../types';

const invitation: FpcInvitation = {
  token: 'test-token',
  companyName: 'Kalinganagar Farmer Producer Company Ltd.',
  nominatedAdmin: 'Test Admin',
  email: 'admin@example.com',
  phoneNumber: '9876543210',
  createdAt: '',
  expiresAt: '',
  status: 'pending',
};

const validStepOne: Partial<FpcBasicDetailsFormData> = {
  legalName: 'Kalinganagar Farmer Producer Company Ltd.',
  cin: 'U01100OD2026PTC000001',
  registrationNumber: 'FPC-ODI-001',
  dateOfIncorporation: '2021-08-12',
  companyCategory: 'Producer Company under Section 378A of CA 2013',
  farmers: '120',
  employees: '6',
  contactEmail: 'admin@example.com',
  contactMobile: '9876543210',
  website: '',
};

const getRocInput = () => screen.getByRole('textbox', { name: /ROC office/i });

describe('FpcBasicDetailsForm ROC Office', () => {
  it('renders a free-text input with an empty value and the requested placeholder', () => {
    render(<FpcBasicDetailsForm invitation={invitation} onSubmit={vi.fn()} />);

    const input = getRocInput();
    expect(input).toHaveAttribute('placeholder', 'Enter ROC office');
    expect(input).toHaveValue('');
    expect(screen.queryByRole('combobox', { name: /ROC office/i })).not.toBeInTheDocument();
  });

  it('accepts an arbitrary ROC office name', async () => {
    const user = userEvent.setup();
    render(<FpcBasicDetailsForm invitation={invitation} onSubmit={vi.fn()} />);

    const input = getRocInput();
    await user.type(input, 'ROC Bhubaneswar');

    expect(input).toHaveValue('ROC Bhubaneswar');
  });

  it('restores an existing ROC office value when editing', () => {
    render(
      <FpcBasicDetailsForm
        invitation={invitation}
        initialData={{ ...validStepOne, rocOffice: 'ROC Kolkata' }}
        onSubmit={vi.fn()}
      />
    );

    expect(getRocInput()).toHaveValue('ROC Kolkata');
  });

  it('disables the input in read-only mode', () => {
    render(
      <FpcBasicDetailsForm
        invitation={invitation}
        initialData={{ ...validStepOne, rocOffice: 'ROC Cuttack' }}
        onSubmit={vi.fn()}
        isReadOnly
      />
    );

    expect(getRocInput()).toBeDisabled();
  });

  it('submits the typed ROC office value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <FpcBasicDetailsForm
        invitation={invitation}
        initialData={validStepOne}
        onSubmit={onSubmit}
      />
    );

    await user.type(getRocInput(), 'ROC Bhubaneswar');
    await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      rocOffice: 'ROC Bhubaneswar',
    });
  });

  it('uses a neutral CIN placeholder rather than a real production identifier', () => {
    render(<FpcBasicDetailsForm invitation={invitation} onSubmit={vi.fn()} />);

    const cinInput = screen.getByRole('textbox', { name: /^CIN/i });
    expect(cinInput).not.toHaveAttribute('placeholder', 'U01100OD2026PTC000001');
    expect(cinInput).toHaveAttribute('placeholder', 'U01100XX2026PTC000000');
  });
});
