import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CreateStockTransferPage } from './pages/CreateStockTransferPage';

vi.mock('../../app/store/hooks', () => ({
  useAppSelector: () => ({
    userId: 'user-1',
    fullName: 'Asha Verma',
    activeRoleCode: 'FpcAdmin',
    permissions: ['inventory:view', 'inventory:create', 'inventory:update', 'inventory:approve'],
  }),
}));

vi.mock('./api/inventoryApi', () => ({
  useGetInventoryGodownsQuery: () => ({
    data: {
      godowns: [
        { storeId: 's-1', storeName: 'Central Godown', status: 'Active', isQuarantineLocation: false },
        { storeId: 's-2', storeName: 'North Godown', status: 'Active', isQuarantineLocation: false },
      ],
    },
    isLoading: false,
  }),
  useGetInventoryCommoditiesQuery: () => ({
    data: { items: [] },
    isFetching: false,
  }),
  useGetInventoryFarmerProductsQuery: () => ({
    data: { items: [] },
    isFetching: false,
  }),
  useGetInventoryTransferByIdQuery: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  usePreviewStockTransferMutation: () => [vi.fn(), { isLoading: false }],
  useCreateTransferDraftMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateTransferDraftMutation: () => [vi.fn(), { isLoading: false }],
  useSubmitTransferRequestMutation: () => [vi.fn(), { isLoading: false }],
}));

describe('CreateStockTransferPage', () => {
  it('renders the stepped create page without horizontal inventory tabs and validates information', () => {
    render(
      <MemoryRouter initialEntries={['/fpc/inventory/transfers/new']}>
        <Routes>
          <Route path="/fpc/inventory/transfers/new" element={<CreateStockTransferPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Create Stock Transfer' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Inventory sections' })).not.toBeInTheDocument();
    for (const label of ['Information', 'Select items', 'Validate stock', 'Review']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(/system generated/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Asha Verma')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue to items' }));
    expect(screen.getByText('Select both source and destination godowns.')).toBeInTheDocument();
  });
});
