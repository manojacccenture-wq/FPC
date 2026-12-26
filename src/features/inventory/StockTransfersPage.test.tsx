import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StockTransfersPage } from './pages/StockTransfersPage';

vi.mock('../../app/store/hooks', () => ({
  useAppSelector: () => ({
    userId: 'user-1',
    activeFpcId: 'fpc-1',
    activeRoleCode: 'FpcAdmin',
    permissions: [
      'inventory:view',
      'inventory:create',
      'inventory:update',
      'inventory:approve',
      'fpc:update',
    ],
  }),
}));

const transferQueryState = vi.hoisted(() => ({
  summaryLoading: false,
  transfersLoading: false,
  godownsLoading: false,
}));

const summaryData = {
  totalTransfers: 1,
  draftCount: 0,
  pendingCount: 1,
  completedCount: 0,
  partiallyReversedCount: 0,
  reversedCount: 0,
  rejectedCount: 0,
  cancelledCount: 0,
  thisMonthCount: 1,
};

const transferRegisterData = {
  items: [
    {
      id: 'trf-1',
      fpcId: 'fpc-1',
      referenceNumber: 'TRF-2026-0001',
      stockDomain: 'Produce',
      transferPurpose: 'Standard',
      isQuarantineTransfer: false,
      itemRefId: 'c-1',
      commodityId: 'c-1',
      itemName: 'Paddy Common',
      itemCode: 'COM-01',
      unit: 'kg',
      fromStoreId: 's-1',
      fromStoreName: 'Central Godown',
      toStoreId: 's-2',
      toStoreName: 'Quarantine Store',
      quantity: 100,
      reversedQuantity: 0,
      netTransferredQuantity: 100,
      status: 'Pending',
      createdByUserId: 'user-2',
      createdByName: 'Maker Admin',
      createdAtUtc: '2026-12-22T10:00:00Z',
      lastModifiedAtUtc: null,
      submittedByUserId: 'user-2',
      submittedByName: 'Maker Admin',
      submittedAtUtc: '2026-12-22T10:01:00Z',
      reviewedByUserId: null,
      reviewedByName: null,
      reviewedAtUtc: null,
      isSelfApproved: false,
    },
  ],
  totalCount: 1,
  pageNumber: 1,
  pageSize: 10,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
  firstItemIndex: 1,
  lastItemIndex: 1,
};

vi.mock('./api/inventoryApi', () => ({
  useGetInventoryGodownsQuery: () =>
    transferQueryState.godownsLoading
      ? { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }
      : {
          data: {
            summary: { totalGodowns: 2, activeGodowns: 2, inactiveGodowns: 0 },
            godowns: [
              { storeId: 's-1', storeName: 'Central Godown', status: 'Active', isQuarantineLocation: false },
              { storeId: 's-2', storeName: 'Quarantine Store', status: 'Active', isQuarantineLocation: true },
            ],
          },
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        },
  useGetInventoryTransferSummaryQuery: () =>
    transferQueryState.summaryLoading
      ? { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }
      : {
          data: summaryData,
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        },
  useGetInventoryTransferRequestsQuery: () =>
    transferQueryState.transfersLoading
      ? { data: undefined, isLoading: true, isFetching: true, isError: false, refetch: vi.fn() }
      : {
          data: transferRegisterData,
          isLoading: false,
          isFetching: false,
          isError: false,
          refetch: vi.fn(),
        },
  useGetInventoryTransferByIdQuery: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  useGetInventoryMovementsQuery: () => ({ data: { items: [], totalCount: 0, totalPages: 1 }, isLoading: false, isError: false, refetch: vi.fn() }),
  useGetInventoryCommoditiesQuery: () => ({ data: { items: [] } }),
  useGetInventoryFarmerProductsQuery: () => ({ data: { items: [] } }),
  useGetStockTransferPolicyQuery: () => ({
    data: {
      fpcId: 'fpc-1',
      requireIndependentApprover: true,
      allowSingleAdminSelfApproval: false,
      liveEligibleApproverCount: 1,
      makerCheckerMandatory: false,
      updatedByUserId: null,
      updatedByName: null,
      updatedReason: null,
      updatedAtUtc: null,
    },
    isLoading: false,
  }),
  useCreateTransferDraftMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateTransferDraftMutation: () => [vi.fn(), { isLoading: false }],
  useSubmitTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useApproveTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useRejectTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useCancelTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useReverseTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateStockTransferPolicyMutation: () => [vi.fn(), { isLoading: false }],
}));

describe('StockTransfersPage', () => {
  beforeEach(() => {
    transferQueryState.summaryLoading = false;
    transferQueryState.transfersLoading = false;
    transferQueryState.godownsLoading = false;
  });

  it('renders KPIs, filters, transfer register without horizontal 7-tab bar, and opens policy modal', () => {
    render(
      <MemoryRouter>
        <StockTransfersPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Stock Transfers' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Inventory sections' })).not.toBeInTheDocument();
    expect(screen.getByText('TRF-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Paddy Common')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByText('1 this month')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New Transfer' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'View Stock Movement' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approval Policy' }));
    expect(screen.getByText('Stock Transfer Approval Policy')).toBeInTheDocument();
    expect(screen.getByText(/Single-admin mode available/i)).toBeInTheDocument();
  });

  it('renders loaded summary while the transfer table is still loading', () => {
    transferQueryState.transfersLoading = true;

    render(
      <MemoryRouter>
        <StockTransfersPage />
      </MemoryRouter>
    );

    expect(screen.getByText('1 this month')).toBeInTheDocument();
    expect(screen.getByText('Loading stock transfers…')).toBeInTheDocument();
  });

  it('renders loaded transfer rows while summary and godown options are loading', () => {
    transferQueryState.summaryLoading = true;
    transferQueryState.godownsLoading = true;

    render(
      <MemoryRouter>
        <StockTransfersPage />
      </MemoryRouter>
    );

    expect(screen.getByText('TRF-2026-0001')).toBeInTheDocument();
    expect(screen.getAllByText('Loading summary…').length).toBeGreaterThan(0);
    expect(screen.queryByText('1 this month')).not.toBeInTheDocument();
  });

  it('opens the transfer movement history modal from the footer', () => {
    render(
      <MemoryRouter>
        <StockTransfersPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'View Stock Movement' }));
    expect(screen.getByText('Stock Movement History')).toBeInTheDocument();
    expect(
      screen.getByText('Posted stock transfer movements. Pending transfers do not appear here.')
    ).toBeInTheDocument();
  });
});
