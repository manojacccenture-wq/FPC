import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '../../app/store/rootReducer';
import { baseApi } from '../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../shared/loading';
import { ShareholderReceiptPage } from '../../roles/fpc-admin/features/shareholders/pages/ShareholderReceiptPage';
import type { ShareholderDetailDto } from './api/shareholdersApi';

const mockUseGetShareholderByIdQuery = vi.fn();

vi.mock('./api/shareholdersApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api/shareholdersApi')>();
  return {
    ...original,
    useGetShareholderByIdQuery: (...args: unknown[]) => mockUseGetShareholderByIdQuery(...args),
  };
});

vi.mock('../fpc/hooks/useFpcLetterhead', () => ({
  useFpcLetterhead: () => ({
    fpcName: 'Green Valley FPC Ltd',
    addressLines: ['Belur, Hassan, Karnataka - 573115'],
    contactLine: 'contact@greenvalleyfpc.in',
    logoUrl: null,
    initials: 'GV',
  }),
}));

function createTestStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
    preloadedState: {
      auth: { activeFpcId: 'fpc-1', activeRole: 'FpcAdmin' } as never,
    },
  });
}

const makeShareholder = (overrides: Partial<ShareholderDetailDto> = {}): ShareholderDetailDto => ({
  id: 'sh-1',
  fpcId: 'fpc-1',
  personId: 'p-1',
  farmerId: 'f-1',
  farmerCode: 'FRM-000012',
  shareholderCode: 'SH-000045',
  fullName: 'Ramesh Chandra Patel',
  mobileNumber: '9876543210',
  maskedMobileNumber: 'XXXXXX3210',
  maskedAadhaar: 'XXXX XXXX 2346',
  village: 'Halebeedu',
  blockName: 'Belur',
  district: 'Hassan',
  state: 'Karnataka',
  pinCode: '573121',
  bankName: 'State Bank of India',
  maskedBankAccountNumber: 'XXXX XXXX 9012',
  totalShares: 5,
  totalShareCapital: 500,
  configuredFaceValuePerShare: 100,
  configuredMaxSharesPerShareholder: 500,
  consentAccepted: true,
  status: 'Submitted',
  isActive: false,
  submittedAtUtc: '2026-12-03T09:00:00Z',
  nominees: [
    {
      id: 'nom-1',
      fullName: 'Sita Patel',
      relationship: 'Spouse',
      maskedAadhaar: 'XXXX XXXX 1111',
      isPrimary: true,
    },
  ],
  subscriptions: [
    {
      id: 'sub-1',
      subscriptionSequence: 1,
      subscriptionType: 'Initial',
      sharesCount: 5,
      appliedMaxShareLimit: 500,
      appliedFaceValuePerShare: 100,
      totalSubscriptionAmount: 500,
      paidAmount: 0,
      status: 'Submitted',
      isLocked: false,
      payments: [
        {
          id: 'pay-1',
          fpcId: 'fpc-1',
          shareholderId: 'sh-1',
          subscriptionId: 'sub-1',
          paymentSequence: 1,
          paymentMode: 'UPI',
          amount: 500,
          upiTransactionRef: 'UPI123456789',
          verificationStatus: 'PendingVerification',
          subscriptionPaidAmount: 0,
          subscriptionTotalAmount: 500,
          subscriptionStatus: 'Submitted',
          shareholderIsActive: false,
        },
      ],
    },
  ],
  ...overrides,
});

const renderReceipt = (initialPath = '/fpc/shareholders/sh-1/receipt') =>
  render(
    <Provider store={createTestStore()}>
      <GlobalLoadingProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/fpc/shareholders/:id/receipt" element={<ShareholderReceiptPage />} />
            <Route path="/fpc/shareholders/:id" element={<div>Shareholder Wizard</div>} />
            <Route path="/fpc/shareholders" element={<div>Shareholders Directory</div>} />
          </Routes>
        </MemoryRouter>
      </GlobalLoadingProvider>
    </Provider>
  );

describe('ShareholderReceiptPage', () => {
  let printRoot: HTMLDivElement;

  beforeEach(() => {
    vi.clearAllMocks();
    printRoot = document.createElement('div');
    printRoot.id = 'print-root';
    document.body.appendChild(printRoot);
  });

  afterEach(() => {
    printRoot.remove();
    vi.restoreAllMocks();
  });

  it('renders Submitted receipt with Pending Verification payment status and never implies confirmation', () => {
    mockUseGetShareholderByIdQuery.mockReturnValue({
      isLoading: false,
      isError: false,
      data: makeShareholder(),
    });

    renderReceipt();

    expect(screen.getByText('Shareholder Application Submitted')).toBeInTheDocument();
    expect(screen.getByText('Payment: Pending Verification')).toBeInTheDocument();
    expect(screen.getAllByText('Green Valley FPC Ltd').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Ramesh Chandra Patel').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('SH-000045').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('UPI123456789').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('₹500.00').length).toBeGreaterThanOrEqual(2);

    // Printable A4 document is portalled into #print-root
    expect(printRoot).toHaveTextContent('SHAREHOLDER REGISTRATION RECEIPT');
    expect(printRoot).toHaveTextContent('SH-000045');
    expect(printRoot).toHaveTextContent('Pending Verification');
  });

  it('renders Approved receipt with Verified payment status', () => {
    const base = makeShareholder({ status: 'Approved', isActive: true, approvedAtUtc: '2026-12-03T10:00:00Z' });
    base.subscriptions[0].payments[0].verificationStatus = 'Verified';
    base.subscriptions[0].payments[0].cashReceiptNo = 'CASH-SH-000045-01';
    base.subscriptions[0].payments[0].paymentMode = 'CASH';

    mockUseGetShareholderByIdQuery.mockReturnValue({
      isLoading: false,
      isError: false,
      data: base,
    });

    renderReceipt();

    expect(screen.getByText('Shareholder Registration Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Payment: Verified')).toBeInTheDocument();
    expect(screen.getAllByText('CASH-SH-000045-01').length).toBeGreaterThanOrEqual(1);
  });

  it('blocks Draft records from displaying a success receipt', () => {
    mockUseGetShareholderByIdQuery.mockReturnValue({
      isLoading: false,
      isError: false,
      data: makeShareholder({ status: 'Draft' }),
    });

    renderReceipt();

    expect(screen.getByText(/still a Draft and has not been submitted/i)).toBeInTheDocument();
    expect(screen.queryByText('SHAREHOLDER REGISTRATION RECEIPT')).not.toBeInTheDocument();
  });

  it('supports Download PDF (with member filename), Print, and Close Receipt navigation', () => {
    mockUseGetShareholderByIdQuery.mockReturnValue({
      isLoading: false,
      isError: false,
      data: makeShareholder(),
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    document.title = 'FPC Portal';

    let titleDuringPrint = '';
    printSpy.mockImplementation(() => {
      titleDuringPrint = document.title;
    });

    renderReceipt();

    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toBe('Shareholder_Registration_Receipt_SH-000045');

    fireEvent.click(screen.getByRole('button', { name: /print receipt/i }));
    expect(printSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: /close receipt/i }));
    expect(screen.getByText('Shareholders Directory')).toBeInTheDocument();
  });
});
