import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../auth/slices/authSlice';
import { StoreForm } from './components/StoreForm';
import { StoreDetailsCards } from './components/StoreDetailsCards';
import { storeFormSchema } from './schemas/store.schema';
import type { StoreDetailsDto } from './types/store.types';

vi.mock('../locations/hooks/useLgdStateDistrictOptions', () => ({
  useLgdStateDistrictOptions: () => ({
    statesData: [{ code: 21, name: 'Odisha' }],
    districtsData: [{ code: 356, name: 'Jajpur' }],
    stateOptions: [{ value: 21, label: 'Odisha' }],
    districtOptions: [{ value: 356, label: 'Jajpur' }],
    effectiveStateCode: 21,
    effectiveDistrictCode: 356,
    hasValidStateCode: true,
    isStatesLoading: false,
    isDistrictsLoading: false,
  }),
}));

const mockStoreDetails: StoreDetailsDto = {
  id: '11111111-1111-1111-1111-111111111111',
  fpcId: '22222222-2222-2222-2222-222222222222',
  fpcName: 'Green Valley FPC',
  fpcCode: 'U01100OD2024PTC000001',
  storeName: 'Jajpur Central',
  storeCode: 'STR-001',
  storeType: 'Retail',
  addressLine: 'Plot 18, Market Road',
  stateCode: 21,
  districtCode: 356,
  state: 'Odisha',
  district: 'Jajpur',
  pinCode: '755001',
  managerName: 'Ramesh Sahu',
  contactNumber: '9437011224',
  email: 'jajpur@greenvalleyfpc.in',
  openingDate: '2026-11-01',
  capacityValue: 500,
  capacityUnit: 'metric tonnes',
  premisesType: 'Owned',
  status: 'Active',
  totalSales: 0,
  inventoryItems: 0,
  bankAndKyc: {
    accountHolder: 'Green Valley FPC',
    bankName: 'State Bank of India',
    maskedAccountNumber: 'XXXX XXXX 4591',
    ifscCode: 'SBIN0000094',
    maskedIdentityNumber: 'XXXX XXXX 6954',
    kycStatus: 'Verified',
  },
  createdAtUtc: '2026-11-06T05:10:00Z',
  lastModifiedAtUtc: null,
};

describe('Automatic Store Code Generation — frontend', () => {
  it('create form has no editable Store Code field and omits storeCode from the payload', async () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <StoreForm mode="create" onSubmit={onSubmit} onCancel={() => {}} />
    );

    expect(screen.queryByText('Store Code')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('STR-001')).not.toBeInTheDocument();
    expect(screen.queryByText('Leave blank to auto-generate sequentially')).not.toBeInTheDocument();
    expect(container.querySelector('input[name="storeCode"]')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('e.g., Jajpur Central'), {
      target: { value: 'Jajpur Central' },
    });
    fireEvent.change(screen.getByPlaceholderText('Plot 18, Market Road'), {
      target: { value: 'Plot 18, Market Road' },
    });
    fireEvent.change(document.getElementById('store-state-native')!, {
      target: { value: '21' },
    });
    fireEvent.change(document.getElementById('store-district-native')!, {
      target: { value: '356' },
    });
    fireEvent.change(screen.getByPlaceholderText('755001'), { target: { value: '755001' } });
    fireEvent.change(screen.getByPlaceholderText('e.g., Ramesh Sahu'), {
      target: { value: 'Ramesh Sahu' },
    });
    fireEvent.change(screen.getByPlaceholderText('10-digit mobile number'), {
      target: { value: '9437011224' },
    });
    fireEvent.change(screen.getByPlaceholderText('store@fpc.in'), {
      target: { value: 'jajpur@greenvalleyfpc.in' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Store' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload).not.toHaveProperty('storeCode');
    expect(payload.storeName).toBe('Jajpur Central');
  });

  it('edit form shows the persisted Store Code read-only and never submits storeCode', async () => {
    const onSubmit = vi.fn();
    const { container } = render(
      <StoreForm
        mode="edit"
        initialData={mockStoreDetails}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    );

    expect(screen.getByText('STR-001')).toBeInTheDocument();
    expect(container.querySelector('input[name="storeCode"]')).toBeNull();
    expect(screen.queryByDisplayValue('STR-001')).not.toBeInTheDocument();
    expect(screen.queryByText('Leave blank to auto-generate sequentially')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('storeCode');
  });

  it('form schema no longer contains a storeCode field', () => {
    const parsed = storeFormSchema.parse({
      storeName: 'Jajpur Central',
      storeType: 'Retail',
      addressLine: 'Plot 18, Market Road',
      stateCode: 21,
      districtCode: 356,
      state: 'Odisha',
      district: 'Jajpur',
      pinCode: '755001',
      managerName: 'Ramesh Sahu',
      contactNumber: '9437011224',
      email: 'jajpur@greenvalleyfpc.in',
      openingDate: '2026-11-01',
      capacityValue: '',
      capacityUnit: 'metric tonnes',
      premisesOption: '',
      customPremises: '',
      status: 'Active',
    });

    expect(parsed).not.toHaveProperty('storeCode');
  });

  it('store details display the persisted generated Store Code read-only', () => {
    const store = configureStore({
      reducer: { auth: authReducer },
    });
    render(
      <Provider store={store}>
        <StoreDetailsCards store={mockStoreDetails} />
      </Provider>
    );

    expect(screen.getByText('Store Code')).toBeInTheDocument();
    expect(screen.getByText('STR-001')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
