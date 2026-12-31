import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '../../app/api/baseApi';
import authReducer from '../auth/slices/authSlice';
import { StoreStatsCards } from './components/StoreStatsCards';
import { StoreAnalyticsRow } from './components/StoreAnalyticsRow';
import { StoreDetailsCards } from './components/StoreDetailsCards';
import type { StoreDetailsDto } from './types/store.types';

const createTestStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware),
  });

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
  premisesType: 'Leased commercial property',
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

describe('Multi-Store UI Components', () => {
  it('renders ₹0.00L and zeroed store metrics when dashboard has no sales or inventory', () => {
    render(
      <StoreStatsCards
        dashboard={{
          totalStores: 2,
          activeStores: 2,
          inactiveStores: 0,
          distinctDistrictsCount: 1,
          activePercentage: 100,
          totalMonthlySales: 0,
          yearMonth: '2026-12',
          districtOptions: [],
          storeWiseSales: [],
          lowStockCount: 0,
          lowStockAlerts: [],
          districtInventoryAvailability: [],
          recentActivities: [],
        }}
      />
    );

    expect(screen.getAllByText('02')).toHaveLength(2);
    expect(screen.getByText('₹0.00L')).toBeInTheDocument();
    expect(screen.getByText('Across 1 district')).toBeInTheDocument();
  });

  it('renders honest empty states in StoreAnalyticsRow without dummy data', () => {
    render(<StoreAnalyticsRow />);
    expect(screen.getByText(/No low-stock alerts/i)).toBeInTheDocument();
    expect(screen.getByText(/No recent store activities recorded yet/i)).toBeInTheDocument();
  });

  it('renders StoreDetailsCards with Identity, Address, Land, and masked Bank and KYC', () => {
    const store = createTestStore();
    vi.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <Provider store={store}>
        <StoreDetailsCards store={mockStoreDetails} />
      </Provider>
    );

    expect(screen.getByText('Identity')).toBeInTheDocument();
    expect(screen.getByText('Address')).toBeInTheDocument();
    expect(screen.getByText('Land')).toBeInTheDocument();
    expect(screen.getByText('Bank and KYC')).toBeInTheDocument();
    expect(screen.getByText('Leased commercial property')).toBeInTheDocument();
    expect(screen.getByText('XXXX XXXX 4591')).toBeInTheDocument();
    expect(screen.getByText('XXXX XXXX 6954')).toBeInTheDocument();
  });
});
