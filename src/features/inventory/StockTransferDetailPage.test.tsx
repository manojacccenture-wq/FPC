import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StockTransferDetailPage } from './pages/StockTransferDetailPage';

vi.mock('../../app/store/hooks', () => ({
  useAppSelector: () => ({
    userId: 'user-1',
    activeRoleCode: 'FpcAdmin',
    permissions: ['inventory:view', 'inventory:update', 'inventory:approve'],
  }),
}));

const completedDetail = {
  id: 'trf-1',
  fpcId: 'fpc-1',
  referenceNumber: 'TRF-2026-0001',
  stockDomain: 'Produce',
  transferPurpose: 'Standard',
  isQuarantineTransfer: false,
  expiredExceptionReason: null,
  itemRefId: 'c-1',
  commodityId: 'c-1',
  itemName: 'Paddy Common',
  itemCode: 'COM-01',
  unit: 'kg',
  fromStoreId: 's-1',
  fromStoreName: 'Central Godown',
  toStoreId: 's-2',
  toStoreName: 'North Godown',
  toStoreIsQuarantine: false,
  quantity: 2000,
  reversedQuantity: 0,
  reversibleQuantity: 2000,
  batchSelectionMode: 'FEFO',
  status: 'Completed',
  createdByUserId: 'user-2',
  createdByName: 'Maker Admin',
  createdAtUtc: '2026-12-22T10:00:00Z',
  lastModifiedByUserId: null,
  lastModifiedByName: null,
  lastModifiedAtUtc: null,
  submittedByUserId: 'user-2',
  submittedByName: 'Maker Admin',
  submittedAtUtc: '2026-12-22T10:01:00Z',
  reviewedByUserId: 'user-1',
  reviewedByName: 'Asha Verma',
  reviewedAtUtc: '2026-12-22T10:05:00Z',
  cancelledByUserId: null,
  cancelledByName: null,
  cancelledAtUtc: null,
  reversedByUserId: null,
  reversedByName: null,
  reversedAtUtc: null,
  isSelfApproved: false,
  selfApprovalJustification: null,
  eligibleApproverCountSnapshot: 2,
  remarks: 'Monthly stock move',
  rejectionReason: null,
  cancellationReason: null,
  reversalReason: null,
  linkedOriginalTransferId: null,
  statusHistory: [],
  lineageEdges: [],
  posting: {
    postedAtUtc: '2026-12-22T10:05:00Z',
    sourceOnHandBefore: 10000,
    sourceOnHandAfter: 8000,
    destinationOnHandBefore: 4900,
    destinationOnHandAfter: 6900,
    sourceMovementId: 'aaaaaaaa-1111-7000-8000-000000000001',
    destinationMovementId: 'bbbbbbbb-2222-7000-8000-000000000002',
  },
};

let mockDetail: Record<string, unknown> = completedDetail;
let mockPolicy: Record<string, unknown> | undefined;

vi.mock('./api/inventoryApi', () => ({
  useGetInventoryTransferByIdQuery: () => ({
    data: mockDetail,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useApproveTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useRejectTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useCancelTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useReverseTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
  useGetStockTransferPolicyQuery: () => ({
    data: mockPolicy,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const renderDetail = () =>
  render(
    <MemoryRouter initialEntries={['/fpc/inventory/transfers/trf-1']}>
      <Routes>
        <Route path="/fpc/inventory/transfers/:id" element={<StockTransferDetailPage />} />
      </Routes>
    </MemoryRouter>
  );

describe('StockTransferDetailPage', () => {
  it('renders the completed transfer with both godown balance rows and movement IDs', () => {
    mockDetail = completedDetail;
    mockPolicy = undefined;
    renderDetail();

    expect(screen.getByRole('heading', { name: 'Transfer completed' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Inventory sections' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Updated stock balances' })).toBeInTheDocument();
    expect(screen.getAllByText('Central Godown').length).toBeGreaterThan(0);
    expect(screen.getAllByText('North Godown').length).toBeGreaterThan(0);
    expect(screen.getAllByText('aaaaaaaa-1111-7000-8000-000000000001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('bbbbbbbb-2222-7000-8000-000000000002').length).toBeGreaterThan(0);
    expect(screen.getByText('-2,000 kg')).toBeInTheDocument();
    expect(screen.getByText('+2,000 kg')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Movement Details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Godown Balances' })).toBeInTheDocument();
  });

  it('shows proactive policy warning and disables Approve & Post when single-admin self-approval is disabled', () => {
    mockDetail = {
      ...completedDetail,
      status: 'Pending',
      createdByUserId: 'user-1',
      submittedByUserId: 'user-1',
      posting: null,
    };
    mockPolicy = {
      fpcId: 'fpc-1',
      requireIndependentApprover: true,
      allowSingleAdminSelfApproval: false,
      liveEligibleApproverCount: 1,
      makerCheckerMandatory: false,
    };
    renderDetail();

    expect(screen.getByText(/Self-approval is disabled by default for this FPC/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Self-approval justification/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve & Post' })).toBeDisabled();
  });

  it('blocks maker self-approval and self-rejection when 2+ eligible FPC Admins exist', () => {
    mockDetail = {
      ...completedDetail,
      status: 'Pending',
      createdByUserId: 'user-1',
      submittedByUserId: 'user-1',
      posting: null,
    };
    mockPolicy = {
      fpcId: 'fpc-1',
      requireIndependentApprover: true,
      allowSingleAdminSelfApproval: true,
      liveEligibleApproverCount: 2,
      makerCheckerMandatory: true,
    };
    renderDetail();

    expect(
      screen.getByText(/Maker-checker is mandatory while 2 eligible FPC Administrators exist/i)
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Rejection or cancellation reason/i), {
      target: { value: 'Withdrawing my request' },
    });
    expect(screen.getByRole('button', { name: 'Approve & Post' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel Request' })).toBeEnabled();
  });

  it('shows self-approval justification textarea and enables Approve & Post for sole admin when policy is enabled', () => {
    mockDetail = {
      ...completedDetail,
      status: 'Pending',
      createdByUserId: 'user-1',
      submittedByUserId: 'user-1',
      posting: null,
    };
    mockPolicy = {
      fpcId: 'fpc-1',
      requireIndependentApprover: true,
      allowSingleAdminSelfApproval: true,
      liveEligibleApproverCount: 1,
      makerCheckerMandatory: false,
    };
    renderDetail();

    expect(screen.getByLabelText(/Self-approval justification/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve & Post' })).toBeEnabled();
  });
});
