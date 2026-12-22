import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { InventoryOverviewPage } from './pages/InventoryOverviewPage';
import { NAVIGATION_CONFIG } from '../../shared/layout/navigation.config';
import { findActiveNavigationMatch } from '../../shared/layout/navigationMatcher';
import type { InventoryOverviewDto } from './types/inventory.types';

const mockOverview: InventoryOverviewDto = {
  totalCommodityItems: 6,
  totalCommodityQuantity: 76950,
  commodityUnit: 'kg',
  lowStockCommodityCount: 1,
  totalFarmerProducts: 12,
  lowStockFarmerProductCount: 2,
  totalGodowns: 3,
  activeGodowns: 3,
  pendingStockOperations: 4,
  pendingReceipts: 2,
  pendingTransfers: 2,
  commodityInventoryValue: 2308500,
  farmerProductInventoryValue: 500000,
  stockInTodayQuantity: 2500,
  stockOutTodayQuantity: 1200,
  todayUnit: 'kg',
  farmerProductUnit: 'bags',
  farmerProductStockInTodayQuantity: 120,
  farmerProductStockOutTodayQuantity: 35,
  pendingFarmerProductReceipts: 2,
  commodityDistribution: [
    { name: 'Paddy', quantity: 42100, unit: 'kg' },
    { name: 'Grade A', quantity: 19000, unit: 'kg' },
  ],
  farmerProductsByUnit: [
    {
      unit: 'KG',
      totalQuantity: 834,
      items: [
        { name: 'Paddy seed', quantity: 775, unit: 'kg' },
        { name: 'Maize seed', quantity: 59, unit: 'kg' },
      ],
    },
    {
      unit: 'OTHER UNITS',
      totalQuantity: 30,
      items: [{ name: 'Sprayer', quantity: 30, unit: 'piece' }],
    },
  ],
  movementTrend: [
    { date: '2026-12-15', label: 'M', inQuantity: 650, outQuantity: 320 },
    { date: '2026-12-16', label: 'T', inQuantity: 780, outQuantity: 450 },
  ],
  godownDistribution: [
    {
      storeId: 's-1',
      storeName: 'Central',
      commodityQuantity: 42100,
      commodityUnit: 'kg',
      farmerProductQuantity: 1255,
      farmerProductUnit: 'bags',
    },
  ],
  recentOperations: [
    {
      id: 'm-1',
      referenceNumber: 'FP-2026-00125',
      itemId: 'i-1',
      itemType: 'Commodity',
      itemName: 'Paddy Common',
      unit: 'kg',
      movementType: 'StockIn',
      movementLabel: 'Stock IN',
      quantity: 500,
      fromStoreId: null,
      fromStoreName: null,
      toStoreId: 's-1',
      toStoreName: 'Central',
      godownLabel: 'Central',
      status: 'Posted',
      note: null,
      createdAtUtc: '2026-12-21T10:00:00Z',
    },
  ],
  selectedDays: 7,
};

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('./api/inventoryApi', () => ({
  useGetInventoryOverviewQuery: () => ({
    data: mockOverview,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('../stores/api/storesApi', () => ({
  useGetStoresQuery: () => ({
    data: { items: [] },
  }),
}));

describe('Inventory module', () => {
  it('nests Commodity and Farmer Product under the Inventory sidebar parent', () => {
    const groups = NAVIGATION_CONFIG.FpcAdmin.groups;
    const inventoryGroup = groups.find((group) => group.id === 'fpc-inventory-group');
    const parent = inventoryGroup?.items[0];
    expect(parent?.name).toBe('Inventory');
    expect(parent?.path).toBe('/fpc/inventory');
    expect(parent?.subItems?.map((item) => item.name)).toEqual(['Commodity', 'Farmer Product']);
    expect(findActiveNavigationMatch('/fpc/inventory', groups)?.item.id).toBe('fpc-inventory');
    expect(findActiveNavigationMatch('/fpc/inventory', groups)?.subItem).toBeUndefined();
    expect(findActiveNavigationMatch('/fpc/inventory/commodity', groups)?.item.id).toBe('fpc-inventory');
    expect(findActiveNavigationMatch('/fpc/inventory/farmer-products', groups)?.item.id).toBe('fpc-inventory');
  });

  it('renders the Inventory Overview reference content without duplicate page tabs', () => {
    render(
      <MemoryRouter>
        <InventoryOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Inventory Overview' })).toBeInTheDocument();
    expect(screen.getAllByText('76,950 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('₹23,08,500')).toBeInTheDocument();
    expect(screen.getByText('Commodity stock distribution')).toBeInTheDocument();
    expect(screen.getByText('Farmer products by unit')).toBeInTheDocument();
    expect(screen.getByText('Stock movement trend')).toBeInTheDocument();
    expect(screen.getByText('Godown distribution')).toBeInTheDocument();
    expect(screen.getByText('Recent operations')).toBeInTheDocument();
    expect(screen.getByText('FP-2026-00125')).toBeInTheDocument();
    expect(screen.getByText('Quick actions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Commodity Inventory' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Transfer Stock' })).toBeInTheDocument();

    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Overview', 'Godowns', 'Transfers', 'Movements', 'Adjustments']);
    expect(screen.queryByRole('tab', { name: 'Commodity' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Farmer products' })).not.toBeInTheDocument();
  });
});
