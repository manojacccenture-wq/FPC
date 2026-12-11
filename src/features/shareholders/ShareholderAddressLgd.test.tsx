import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { useForm } from 'react-hook-form';
import { baseApi } from '../../app/api/baseApi';
import { ShareholderAddressStepForm } from './components/wizard/ShareholderAddressStepForm';
import {
  DEFAULT_SHAREHOLDER_FORM_VALUES,
  type ShareholderFormValues,
} from './types/shareholderWizard.types';

vi.mock('../locations/api/locationsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../locations/api/locationsApi')>();
  return {
    ...actual,
    useGetStatesQuery: () => ({
      data: [
        { code: 21, name: 'Odisha' },
        { code: 10, name: 'Bihar' },
      ],
      isLoading: false,
    }),
    useGetDistrictsByStateQuery: (stateCode: number) => ({
      data:
        stateCode === 21
          ? [{ code: 356, name: 'Jajpur' }]
          : stateCode === 10
            ? [{ code: 188, name: 'Araria' }]
            : [],
      isLoading: false,
    }),
    useLazyGetVillagesByDistrictQuery: () => [
      vi.fn().mockResolvedValue({
        data: {
          items: [{ code: 400001, name: 'Badampahar' }],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 50,
          totalPages: 1,
        },
      }),
      { isFetching: false },
    ],
  };
});

const createTestStore = () =>
  configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });

const TestHost: React.FC<{ initial?: Partial<ShareholderFormValues> }> = ({ initial }) => {
  const form = useForm<ShareholderFormValues>({
    defaultValues: { ...DEFAULT_SHAREHOLDER_FORM_VALUES, ...initial },
  });
  return <ShareholderAddressStepForm form={form} />;
};

describe('ShareholderAddressStepForm LGD Integration', () => {
  it('loads LGD states/districts, resets district on state change, and preserves free-text Block/GP', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const store = createTestStore();
    render(
      <Provider store={store}>
        <TestHost initial={{ state: 'Odisha', stateCode: 21, district: 'Jajpur', districtCode: 356 }} />
      </Provider>
    );

    const stateTrigger = screen.getByRole('button', { name: /State/i });
    const districtTrigger = screen.getByRole('button', { name: /District/i });

    expect(stateTrigger).toHaveTextContent('Odisha');
    expect(districtTrigger).toHaveTextContent('Jajpur');

    // Free-text inputs remain text inputs
    expect((screen.getByLabelText(/Block \/ Taluka/i) as HTMLInputElement).type).toBe('text');
    expect((screen.getByLabelText(/Gram Panchayat/i) as HTMLInputElement).type).toBe('text');

    // Switching State resets District
    fireEvent.click(stateTrigger);
    fireEvent.click(await screen.findByRole('option', { name: 'Bihar' }));

    expect(stateTrigger).toHaveTextContent('Bihar');
    expect(districtTrigger).toHaveTextContent('Select district');
  });
});
