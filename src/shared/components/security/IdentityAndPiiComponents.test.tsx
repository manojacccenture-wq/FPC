import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IdentityLookupBanner } from '../identity/IdentityLookupBanner';
import { RevealablePiiField } from './RevealablePiiField';

describe('IdentityLookupBanner', () => {
  it('displays matched person candidates and invokes onSelectMatch', async () => {
    const user = userEvent.setup();
    const onSelectMatch = vi.fn();

    render(
      <IdentityLookupBanner
        status="matched"
        matches={[
          {
            personId: 'person-1',
            fullName: 'Pramod Kumar Sahoo',
            maskedAadhaar: '••••••••7216',
            farmerCode: 'FPC-062',
            isFarmer: true,
            village: 'Green Valley',
          },
        ]}
        onSelectMatch={onSelectMatch}
      />
    );

    expect(screen.getByText('Pramod Kumar Sahoo')).toBeInTheDocument();
    expect(screen.getByText(/Farmer · FPC-062/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Link Member/i }));
    expect(onSelectMatch).toHaveBeenCalledWith(expect.objectContaining({ personId: 'person-1' }));
  });
});

describe('RevealablePiiField', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('masks values by default, hides reveal control when unauthorized, and auto-hides plaintext', async () => {
    const onReveal = vi.fn().mockResolvedValue('2341 2341 7216');

    const { rerender } = render(
      <RevealablePiiField
        recordKey="farmer-1:aadhaar"
        label="Aadhaar Number"
        maskedValue="••••••••7216"
        canReveal={false}
        onReveal={onReveal}
      />
    );

    expect(screen.getByTestId('pii-field-value')).toHaveTextContent('••••••••7216');
    expect(screen.queryByRole('button', { name: /Reveal securely/i })).not.toBeInTheDocument();

    vi.useFakeTimers();

    rerender(
      <RevealablePiiField
        recordKey="farmer-1:aadhaar"
        label="Aadhaar Number"
        maskedValue="••••••••7216"
        canReveal
        onReveal={onReveal}
        autoHideMs={5000}
      />
    );

    const revealBtn = screen.getByRole('button', { name: /Reveal securely/i });
    await act(async () => {
      revealBtn.click();
    });

    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('pii-field-value')).toHaveTextContent('2341 2341 7216');

    // Navigating to a different record immediately resets ephemeral state
    rerender(
      <RevealablePiiField
        recordKey="farmer-2:aadhaar"
        label="Aadhaar Number"
        maskedValue="••••••••9911"
        canReveal
        onReveal={onReveal}
        autoHideMs={5000}
      />
    );
    expect(screen.getByTestId('pii-field-value')).toHaveTextContent('••••••••9911');

    // Re-reveal and verify timeout auto-hides
    await act(async () => {
      screen.getByRole('button', { name: /Reveal securely/i }).click();
    });
    expect(screen.getByTestId('pii-field-value')).toHaveTextContent('2341 2341 7216');

    await act(async () => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.getByTestId('pii-field-value')).toHaveTextContent('••••••••9911');
  });
});
