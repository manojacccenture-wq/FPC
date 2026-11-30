import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RevealablePiiField } from '../../shared/components/security/RevealablePiiField';
import { stripPiiForOfflineStorage } from '../farmers/services/farmerOfflineDrafts';

describe('Phase 7 & 8 Frontend PII Security', () => {
  it('strips plaintext Aadhaar and bank account keys before any Dexie offline persistence', () => {
    const rawDraft = {
      fullName: 'Pramod Kumar Sahoo',
      village: 'Salipur',
      aadhaarNumber: '234123412346',
      accountNumber: '123456789012',
      nominees: [
        {
          fullName: 'Anita Sahoo',
          aadhaarNumber: '987654321012',
          relationship: 'Spouse',
        },
      ],
    };

    const sanitized = stripPiiForOfflineStorage(rawDraft);
    const json = JSON.stringify(sanitized);

    expect(json).not.toContain('234123412346');
    expect(json).not.toContain('123456789012');
    expect(json).not.toContain('987654321012');
    expect(sanitized.fullName).toBe('Pramod Kumar Sahoo');
  });

  it('displays clear HTTP 429 Retry-After message when PII reveal rate limit triggers', async () => {
    const user = userEvent.setup();
    const onReveal = vi.fn().mockRejectedValue({
      status: 429,
      data: { status: 429, retryAfterSeconds: 45 },
    });

    render(
      <RevealablePiiField
        recordKey="person-429:aadhaar"
        label="Aadhaar Number"
        maskedValue="XXXX XXXX 7216"
        canReveal
        onReveal={onReveal}
      />
    );

    await user.click(screen.getByRole('button', { name: /Reveal securely/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/HTTP 429.*45 seconds/i);
    });
  });
});
