import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { rootReducer } from '../../../app/store/rootReducer';
import { baseApi } from '../../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../../shared/loading';
import { FarmerReviewStep } from './FarmerReviewStep';
import { createEmptySurveyFormValues } from '../../farmer-surveys/services/surveyFormMapper';

const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }).concat(baseApi.middleware),
});

const documentMeta = {
  letterhead: {
    fpcName: 'Test FPC',
    addressLines: [],
    contactLine: '',
    logoUrl: null,
    initials: 'TF',
  },
  statusLabel: 'Draft — not submitted',
};

const renderReview = (
  overrides: Partial<React.ComponentProps<typeof FarmerReviewStep>> = {}
) =>
  render(
    <Provider store={store}>
      <GlobalLoadingProvider>
        <FarmerReviewStep
          identity={{ fullName: 'Sita Devi', maskedAadhaar: 'XXXX XXXX 2346' }}
          address={{ village: 'Danagadi' }}
          survey={createEmptySurveyFormValues({ village: 'Danagadi' })}
          personId={null}
          primaryBankAccountId={null}
          pendingAccounts={[]}
          consentAccepted={false}
          onConsentChange={vi.fn()}
          onEditStep={vi.fn()}
          onPrint={vi.fn()}
          onSubmit={vi.fn()}
          isSubmitting={false}
          submitLabel="Submit"
          documentMeta={documentMeta}
          {...overrides}
        />
      </GlobalLoadingProvider>
    </Provider>
  );

describe('FarmerReviewStep consent and submission controls', () => {
  it('shows exactly one final submit action on the Review & Submit screen', () => {
    renderReview();

    const submitButtons = screen.getAllByRole('button', { name: /^submit$/i });
    expect(submitButtons).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /submit registration/i })).not.toBeInTheDocument();
  });

  it('renders the single consent checkbox here and nowhere else in the step', () => {
    renderReview();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(1);
    expect(checkboxes[0]).toHaveAttribute('id', 'farmer-consent');
    expect(checkboxes[0]).not.toBeChecked();
  });

  it('renders the Farmer photograph uploader on the Review & Submit step', () => {
    renderReview({ farmerId: 'farmer-1' });

    expect(screen.getByText(/farmer photograph/i)).toBeInTheDocument();
    expect(screen.getByText(/upload photograph/i)).toBeInTheDocument();
  });

  it('reports the acceptance and shows the inline error until it is given', async () => {
    const onConsentChange = vi.fn();
    const { rerender } = renderReview({ onConsentChange });

    await userEvent.click(screen.getByRole('checkbox', { name: /consented to its use/i }));
    expect(onConsentChange).toHaveBeenCalledWith(true);

    rerender(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <FarmerReviewStep
            identity={{ fullName: 'Sita Devi', maskedAadhaar: 'XXXX XXXX 2346' }}
            address={{ village: 'Danagadi' }}
            survey={createEmptySurveyFormValues({ village: 'Danagadi' })}
            personId={null}
            primaryBankAccountId={null}
            pendingAccounts={[]}
            consentAccepted={false}
            onConsentChange={onConsentChange}
            consentError="Consent is required to continue."
            onEditStep={vi.fn()}
            onPrint={vi.fn()}
            onSubmit={vi.fn()}
            isSubmitting={false}
            submitLabel="Submit"
            documentMeta={documentMeta}
          />
        </GlobalLoadingProvider>
      </Provider>
    );

    const alerts = screen.getAllByRole('alert').map((node) => node.textContent ?? '');
    expect(alerts.some((text) => /consent is required/i.test(text))).toBe(true);
  });
});
