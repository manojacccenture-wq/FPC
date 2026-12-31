import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '../../../../../app/store/rootReducer';
import { baseApi } from '../../../../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../../../../shared/loading';
import { FarmersPage } from './FarmersPage';
import type { FarmerDto } from '../../../../../shared/api/endpoints/farmers.endpoints';

const mockUseGetFarmersPagedQuery = vi.fn();
const mockDeleteApprovedFarmer = vi.fn();
const mockDeleteDraftFarmer = vi.fn();

vi.mock('../../../../../features/farmers/api/farmersApi', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../../../features/farmers/api/farmersApi')>();
  return {
    ...original,
    useGetFarmersPagedQuery: (...args: unknown[]) => mockUseGetFarmersPagedQuery(...args),
    useDeleteApprovedFarmerMutation: () => [mockDeleteApprovedFarmer, { isLoading: false }],
    useDeleteDraftFarmerMutation: () => [mockDeleteDraftFarmer, { isLoading: false }],
  };
});

const SAMPLE_FARMERS: FarmerDto[] = [
  {
    id: 'f-1',
    memberCode: 'FRM-000010',
    fullName: 'Ramesh Patel',
    fatherOrSpouseName: 'Suresh Patel',
    village: 'Halebeedu',
    maskedAadhaar: 'XXXX XXXX 2346',
    aadhaarLastFour: '2346',
    maskedMobileNumber: 'XXXXXX3210',
    totalLandAcres: 3.5,
    shareCount: 5,
    status: 'Approved',
    syncVersion: 1,
    createdAtUtc: '2026-12-03T09:00:00Z',
  },
  {
    id: 'f-2',
    memberCode: 'FRM-000011',
    fullName: 'Draft Farmer',
    fatherOrSpouseName: '',
    village: 'Belur',
    maskedAadhaar: 'XXXX XXXX 9999',
    aadhaarLastFour: '9999',
    maskedMobileNumber: 'XXXXXX1111',
    totalLandAcres: 1.25,
    shareCount: 0,
    status: 'Draft',
    syncVersion: 1,
    createdAtUtc: '2026-12-03T09:05:00Z',
  },
];

function renderPage() {
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
    preloadedState: {
      auth: { activeFpcId: 'fpc-1', activeRole: 'FpcAdmin' } as never,
    },
  });

  return render(
    <Provider store={store}>
      <GlobalLoadingProvider>
        <MemoryRouter initialEntries={['/fpc/farmers']}>
          <Routes>
            <Route path="/fpc/farmers" element={<FarmersPage />} />
            <Route path="/fpc/farmers/new" element={<div>New Farmer Wizard</div>} />
            <Route path="/fpc/farmers/:id" element={<div>Edit Farmer Wizard</div>} />
            <Route path="/fpc/surveys" element={<div>Surveys Page</div>} />
          </Routes>
        </MemoryRouter>
      </GlobalLoadingProvider>
    </Provider>
  );
}

describe('FarmersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseGetFarmersPagedQuery.mockReturnValue({
      isLoading: false,
      isFetching: false,
      data: {
        items: SAMPLE_FARMERS,
        totalCount: 2,
        totalPages: 1,
        pageNumber: 1,
        pageSize: 10,
      },
    });
    mockDeleteApprovedFarmer.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockDeleteDraftFarmer.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('renders farmer rows via shared Table with expected columns and actions', () => {
    renderPage();

    expect(screen.getByText('FRM-000010')).toBeInTheDocument();
    expect(screen.getByText('Ramesh Patel')).toBeInTheDocument();
    expect(screen.getByText('S/o / W/o: Suresh Patel')).toBeInTheDocument();
    expect(screen.getByText('Halebeedu')).toBeInTheDocument();
    expect(screen.getByText('3.50')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    expect(screen.getByRole('menuitem', { name: /view \/ amend/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Draft Farmer' }));
    expect(screen.getByRole('menuitem', { name: /edit draft/i })).toBeInTheDocument();
  });

  it('updates search and village filters independently and passes exact query params', async () => {
    renderPage();

    fireEvent.change(screen.getByPlaceholderText(/search by name, member code, village/i), {
      target: { value: 'Ramesh' },
    });
    fireEvent.change(screen.getByPlaceholderText(/filter by village/i), {
      target: { value: 'Belur' },
    });

    await waitFor(() => {
      expect(mockUseGetFarmersPagedQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({
          pageNumber: 1,
          pageSize: 10,
          search: 'Ramesh',
          status: undefined,
          village: 'Belur',
        })
      );
    });
  });

  it('opens Option A and Option B deletion modals and handles Draft deletion & error banner', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^delete$/i }));
    expect(screen.getByText('Option A — Soft-Delete Approved Farmer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Draft Farmer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^delete draft$/i }));
    expect(screen.getByText('Option B — Delete Farmer Draft')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^delete draft$/i }));

    await waitFor(() => {
      expect(mockDeleteDraftFarmer).toHaveBeenCalledWith('f-2');
    });

    // Error banner displays when deletion fails
    mockDeleteDraftFarmer.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Server failure')),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Draft Farmer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^delete draft$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^delete draft$/i }));

    expect(await screen.findByText(/Unable to delete draft farmer|Server failure/i)).toBeInTheDocument();
  });

  it('navigates to Register Farmer when clicking primary CTA', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /register farmer/i }));
    expect(screen.getByText('New Farmer Wizard')).toBeInTheDocument();
  });
});
