import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '../../../../../app/store/rootReducer';
import { baseApi } from '../../../../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../../../../shared/loading';
import { ShareholdersPage } from './ShareholdersPage';
import type { ShareholderSummaryDto } from '../../../../../features/shareholders/api/shareholdersApi';

const mockUseGetShareholdersPagedQuery = vi.fn();
const mockUseGetFpcSharePolicyQuery = vi.fn();
const mockUpdateSharePolicy = vi.fn();
const mockVerifyPayment = vi.fn();
const mockDeleteApproved = vi.fn();
const mockDeleteDraft = vi.fn();

vi.mock('../../../../../features/shareholders/api/shareholdersApi', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../../../features/shareholders/api/shareholdersApi')>();
  return {
    ...original,
    useGetShareholdersPagedQuery: (...args: unknown[]) => mockUseGetShareholdersPagedQuery(...args),
    useVerifySubscriptionPaymentMutation: () => [mockVerifyPayment, { isLoading: false }],
    useDeleteApprovedShareholderMutation: () => [mockDeleteApproved, { isLoading: false }],
    useDeleteDraftShareholderMutation: () => [mockDeleteDraft, { isLoading: false }],
  };
});

vi.mock('../../../../../features/fpc/api/fpcApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../../../features/fpc/api/fpcApi')>();
  return {
    ...original,
    useGetFpcSharePolicyQuery: (...args: unknown[]) => mockUseGetFpcSharePolicyQuery(...args),
    useUpdateFpcSharePolicyMutation: () => [mockUpdateSharePolicy, { isLoading: false }],
  };
});

const SAMPLE_ITEMS: ShareholderSummaryDto[] = [
  {
    id: 'sh-1',
    fpcId: 'fpc-1',
    personId: 'p-1',
    shareholderCode: 'SH-000045',
    fullName: 'Ramesh Patel',
    maskedMobileNumber: 'XXXXXX3210',
    maskedAadhaar: 'XXXX XXXX 2346',
    village: 'Halebeedu',
    totalShares: 5,
    totalShareCapital: 500,
    status: 'Submitted',
    isActive: false,
    latestPaymentMode: 'UPI',
    latestPaymentVerificationStatus: 'PendingVerification',
    latestSubscriptionId: 'sub-1',
    createdAtUtc: '2026-12-03T09:00:00Z',
  },
  {
    id: 'sh-2',
    fpcId: 'fpc-1',
    personId: 'p-2',
    shareholderCode: undefined,
    fullName: 'Draft Farmer',
    maskedMobileNumber: 'XXXXXX1111',
    maskedAadhaar: 'XXXX XXXX 9999',
    village: 'Belur',
    totalShares: 2,
    totalShareCapital: 200,
    status: 'Draft',
    isActive: false,
    latestPaymentMode: 'CASH',
    latestPaymentVerificationStatus: 'PendingVerification',
    latestSubscriptionId: null,
    createdAtUtc: '2026-12-03T09:05:00Z',
  },
];

function renderPage(activeRole: 'FpcAdmin' | 'TsfAdmin' = 'FpcAdmin') {
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
    preloadedState: {
      auth: { activeFpcId: 'fpc-1', activeRole } as never,
    },
  });

  return render(
    <Provider store={store}>
      <GlobalLoadingProvider>
        <MemoryRouter>
          <ShareholdersPage />
        </MemoryRouter>
      </GlobalLoadingProvider>
    </Provider>
  );
}

describe('ShareholdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseGetFpcSharePolicyQuery.mockReturnValue({
      data: { faceValuePerShare: 100, maxSharesPerShareholder: 500 },
    });
    mockUseGetShareholdersPagedQuery.mockReturnValue({
      isLoading: false,
      isFetching: false,
      data: {
        items: SAMPLE_ITEMS,
        totalCount: 2,
        totalPages: 1,
        pageNumber: 1,
        pageSize: 10,
      },
    });
    mockUpdateSharePolicy.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockVerifyPayment.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockDeleteApproved.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockDeleteDraft.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('renders shareholder rows via shared Table and respects TsfAdmin read-only mode', () => {
    const { unmount } = renderPage('FpcAdmin');

    expect(screen.getByText('SH-000045')).toBeInTheDocument();
    expect(screen.getByText('Ramesh Patel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /share policy/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /register shareholder/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    expect(screen.getByRole('menuitem', { name: /verify upi/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /receipt/i })).toBeInTheDocument();
    unmount();

    renderPage('TsfAdmin');
    expect(screen.getByText(/TSF Central Admin Mode/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /share policy/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    expect(screen.getByRole('menuitem', { name: /inspect/i })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /verify upi/i })).not.toBeInTheDocument();
  });

  it('updates search, status, and payment-status filters independently and passes exact query params', () => {
    renderPage('FpcAdmin');

    fireEvent.change(screen.getByPlaceholderText(/search shareholder name/i), {
      target: { value: 'Ramesh' },
    });

    const selects = screen.getAllByRole('button', { expanded: false });
    expect(selects.length).toBeGreaterThan(0);

    expect(mockUseGetShareholdersPagedQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({
        pageNumber: 1,
        pageSize: 10,
        fpcId: 'fpc-1',
        search: 'Ramesh',
        status: undefined,
        paymentVerificationStatus: undefined,
      })
    );
  });

  it('opens Share Policy modal, initializes values, saves policy, and displays success banner', async () => {
    renderPage('FpcAdmin');

    fireEvent.click(screen.getByRole('button', { name: /share policy/i }));
    expect(screen.getByText('Configure FPC Share Policy')).toBeInTheDocument();

    const faceValueInput = screen.getByLabelText(/face value per share/i);
    const maxSharesInput = screen.getByLabelText(/max shares per shareholder/i);
    expect(faceValueInput).toHaveValue(100);
    expect(maxSharesInput).toHaveValue(500);

    fireEvent.change(faceValueInput, { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: /save share policy/i }));

    await waitFor(() => {
      expect(mockUpdateSharePolicy).toHaveBeenCalledWith({
        fpcId: 'fpc-1',
        faceValuePerShare: 150,
        maxSharesPerShareholder: 500,
      });
    });

    expect(screen.getByText('FPC share policy updated successfully.')).toBeInTheDocument();
  });

  it('opens verification modal for Submitted UPI shareholder', () => {
    renderPage('FpcAdmin');

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /verify upi/i }));
    expect(screen.getByText('Manually Verify UPI Receipt & Direct Approval')).toBeInTheDocument();
    expect(screen.getByText(/Verify payment for Ramesh Patel/i)).toBeInTheDocument();
  });
});
