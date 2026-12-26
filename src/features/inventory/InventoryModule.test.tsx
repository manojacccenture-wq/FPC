import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { InventoryOverviewPage } from './pages/InventoryOverviewPage';
import { CommodityInventoryPage } from './pages/CommodityInventoryPage';
import { InventoryItemsPage } from './pages/InventoryItemsPage';
import { GodownManagementPage } from './pages/GodownManagementPage';
import { GodownDetailPage } from './pages/GodownDetailPage';
import { NAVIGATION_CONFIG } from '../../shared/layout/navigation.config';
import { findActiveNavigationMatch } from '../../shared/layout/navigationMatcher';
import type {
  InventoryCommodityRegisterDto,
  InventoryFarmerProductDetailDto,
  InventoryFarmerProductRegisterDto,
  InventoryGodownDetailDto,
  InventoryGodownsDto,
  InventoryMovementDto,
  InventoryOverviewDto,
} from './types/inventory.types';

const mockRegister: InventoryCommodityRegisterDto = {
  items: [
    {
      commodityId: 'com-1',
      fpcId: 'fpc-1',
      fpcName: 'Test FPC',
      code: 'COM-001',
      name: 'Paddy',
      unit: 'kg',
      godownCount: 1,
      onHandQuantity: 100,
      reservedQuantity: 10,
      availableQuantity: 90,
      valuationRatePerKg: null,
      stockValue: null,
      reorderLevelKg: null,
      isOutOfStock: false,
      isLowStock: false,
      stockStatus: 'InStock',
      settingsUpdatedAtUtc: null,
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
  summary: {
    totalCommodities: 1,
    totalOnHandKg: 100,
    totalReservedKg: 10,
    totalAvailableKg: 90,
    inStockCount: 1,
    lowStockCount: 0,
    outOfStockCount: 0,
    valuationConfiguredCount: 0,
    valuationNotConfiguredCount: 1,
    valuationPartial: false,
    totalStockValue: 0,
    reorderConfiguredCount: 0,
    reorderNotConfiguredCount: 1,
  },
};

const mockMovements: InventoryMovementDto[] = [];

const mockFarmerRegister: InventoryFarmerProductRegisterDto = {
  items: [
    {
      inputProductId: 'fp-1',
      fpcId: 'fpc-1',
      sku: 'INP-2026-0001',
      name: 'Paddy Seed MTU-1010',
      category: 'Seeds',
      packDescription: '25 kg bag',
      unit: 'kg',
      onHandQuantity: 775,
      reservedQuantity: 0,
      availableQuantity: 775,
      purchaseValue: 38750,
      unitCost: 50,
      costBasis: 'BatchCost',
      isPartialCost: false,
      reorderLevel: 200,
      manualValuationRate: null,
      supplierId: 'sup-1',
      supplierName: 'GreenGrow',
      supplierCount: 2,
      isActive: true,
      isLowStock: false,
      isOutOfStock: false,
      stockStatus: 'Active',
      godownCount: 2,
      lastMovementAtUtc: '2026-12-22T08:00:00Z',
    },
    {
      inputProductId: 'fp-2',
      fpcId: 'fpc-1',
      sku: 'INP-2026-0002',
      name: 'Neem Pesticide',
      category: 'Pesticide',
      packDescription: '1 L bottle',
      unit: 'litre',
      onHandQuantity: 40,
      reservedQuantity: 0,
      availableQuantity: 40,
      purchaseValue: null,
      unitCost: null,
      costBasis: 'NotConfigured',
      isPartialCost: false,
      reorderLevel: null,
      manualValuationRate: null,
      supplierId: null,
      supplierName: null,
      supplierCount: 0,
      isActive: true,
      isLowStock: false,
      isOutOfStock: false,
      stockStatus: 'Active',
      godownCount: 1,
      lastMovementAtUtc: null,
    },
  ],
  totalCount: 2,
  pageNumber: 1,
  pageSize: 10,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
  firstItemIndex: 1,
  lastItemIndex: 2,
  summary: {
    totalProducts: 2,
    lowStockCount: 0,
    outOfStockCount: 0,
    pendingReceiptsCount: 3,
    periodLabel: 'Today',
    isCustomDateRange: false,
    stockInByUnit: [
      { unit: 'bag', quantity: 120 },
      { unit: 'kg', quantity: 40 },
    ],
    stockOutByUnit: [{ unit: 'bag', quantity: 35 }],
    totalInventoryValue: 38750,
    valuationPartial: true,
    valuationConfiguredCount: 1,
    unconfiguredValuationCount: 1,
    reorderConfiguredCount: 1,
    reorderNotConfiguredCount: 1,
  },
  unitGroups: [
    {
      groupKey: 'KG',
      title: 'Seeds · kg',
      subtitle: 'Only compatible stock',
      unit: 'kg',
      totalQuantity: 775,
      items: [{ inputProductId: 'fp-1', name: 'Paddy Seed MTU-1010', quantity: 775, unit: 'kg' }],
    },
    {
      groupKey: 'BAGS',
      title: 'Inputs · bags',
      subtitle: 'Only bagged inputs',
      unit: 'bag',
      totalQuantity: 0,
      items: [],
    },
    {
      groupKey: 'OTHER_UNITS',
      title: 'Other units',
      subtitle: 'Litres · units · nos · kits · packs',
      unit: null,
      totalQuantity: null,
      items: [{ inputProductId: 'fp-2', name: 'Neem Pesticide', quantity: 40, unit: 'litre' }],
    },
  ],
  availableUnits: ['kg', 'bag', 'litre', 'unit', 'nos', 'kit', 'pack'],
};

const mockFarmerDetail: InventoryFarmerProductDetailDto = {
  inputProductId: 'fp-1',
  fpcId: 'fpc-1',
  sku: 'INP-2026-0001',
  name: 'Paddy Seed MTU-1010',
  category: 'Seeds',
  packDescription: '25 kg bag',
  unit: 'kg',
  isActive: true,
  isBatchTracked: true,
  isExpiryTracked: true,
  isManufacturingDateTracked: false,
  onHandQuantity: 775,
  reservedQuantity: 0,
  availableQuantity: 775,
  reorderLevel: 200,
  manualValuationRate: null,
  unitCost: 50,
  purchaseValue: 38750,
  costBasis: 'BatchCost',
  isPartialCost: false,
  isLowStock: false,
  isOutOfStock: false,
  stockStatus: 'Active',
  stocks: [
    {
      storeId: 's-1',
      storeName: 'Central',
      storeCode: 'STR-001',
      quantityOnHand: 775,
      reservedQuantity: 0,
      availableQuantity: 775,
    },
  ],
  batches: [
    {
      batchId: 'b-1',
      rootLotId: 'b-1',
      storeId: 's-1',
      storeName: 'Central',
      batchNumber: 'BAT-01',
      supplierId: 'sup-1',
      supplierName: 'GreenGrow',
      manufacturingDate: null,
      expiryDate: '2027-06-30',
      remainingQuantity: 775,
      unit: 'kg',
      originalUnitCost: 50,
      lineValue: 38750,
    },
  ],
  suppliers: [
    {
      supplierId: 'sup-1',
      supplierName: 'GreenGrow',
      supplierSku: 'GG-1010',
      unitPrice: 50,
      isPreferred: true,
    },
  ],
  recentMovements: [],
};

const mockOverview: InventoryOverviewDto = {
  totalCommodityItems: 6,
  totalCommodityQuantity: 76950,
  commodityUnit: 'kg',
  lowStockCommodityCount: 1,
  totalFarmerProducts: 12,
  lowStockFarmerProductCount: 2,
  farmerProductLowStockConfigured: true,
  totalGodowns: 3,
  activeGodowns: 3,
  activeReservationCount: 2,
  totalReservedQuantity: 1500,
  commodityInventoryValue: 2308500,
  commodityValuationPartial: false,
  unconfiguredCommodityValuationCount: 0,
  farmerProductInventoryValue: null,
  stockInTodayQuantity: 2500,
  stockOutTodayQuantity: 1200,
  todayUnit: 'kg',
  farmerProductUnit: 'bags',
  farmerProductStockInTodayQuantity: 120,
  farmerProductStockOutTodayQuantity: 35,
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
      commodityId: 'i-1',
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
      sourceType: 'Produce Purchase',
      createdAtUtc: '2026-12-21T10:00:00Z',
    },
  ],
  selectedDays: 7,
};

const mockGodowns: InventoryGodownsDto = {
  summary: {
    totalGodowns: 2,
    activeGodowns: 1,
    inactiveGodowns: 1,
  },
  godowns: [
    {
      storeId: 'store-1',
      fpcId: 'fpc-1',
      storeName: 'Central Godown',
      storeCode: 'STR-001',
      storeType: 'MainStore',
      managerName: 'Ravi Kumar',
      status: 'Active',
      commodityQuantityKg: 42100,
      farmerProductsByUnit: [
        { unit: 'bag', quantity: 1255 },
        { unit: 'litre', quantity: 40 },
      ],
      itemCount: 18,
      lowStockAlertCount: 1,
      reorderConfiguredItemCount: 3,
      lastMovementAtUtc: '2026-12-22T05:12:00Z',
    },
    {
      storeId: 'store-2',
      fpcId: 'fpc-1',
      storeName: 'North Annex',
      storeCode: 'STR-002',
      storeType: 'SubStore',
      managerName: 'Suresh',
      status: 'Inactive',
      commodityQuantityKg: 0,
      farmerProductsByUnit: [],
      itemCount: 0,
      lowStockAlertCount: 0,
      reorderConfiguredItemCount: 0,
      lastMovementAtUtc: null,
    },
  ],
};

const mockGodownDetail: InventoryGodownDetailDto = {
  storeId: 'store-1',
  fpcId: 'fpc-1',
  storeName: 'Central Godown',
  storeCode: 'STR-001',
  storeType: 'MainStore',
  managerName: 'Ravi Kumar',
  status: 'Active',
  addressLine: 'Plot 12, Industrial Estate',
  district: 'Jajpur',
  state: 'Odisha',
  pinCode: '755001',
  contactNumber: '9876543210',
  capacityValue: 500,
  capacityUnit: 'MT',
  openingDate: '2025-04-01',
  lastAuditAtUtc: null,
  lastAuditStatus: null,
  commodityQuantityKg: 42100,
  commodityItemCount: 2,
  commodityValue: 1263000,
  commodityValuationPartial: false,
  commodityUnvaluedCount: 0,
  farmerProductsByUnit: [
    { unit: 'bag', quantity: 1255 },
    { unit: 'litre', quantity: 40 },
  ],
  farmerProductItemCount: 2,
  farmerProductValue: 184500,
  farmerProductValuationPartial: true,
  farmerProductUnvaluedCount: 1,
  totalStoredItems: 4,
  stockItems: [
    {
      itemId: 'com-1',
      itemType: 'Commodity',
      sku: 'COM-01',
      name: 'Paddy Common',
      onHandQuantity: 31500,
      reservedQuantity: 0,
      availableQuantity: 31500,
      unit: 'kg',
      value: 787500,
      isPartialValue: false,
      status: 'Active',
      lastMovementAtUtc: '2026-12-12T10:00:00Z',
      lastMovementReference: 'FP-125',
    },
    {
      itemId: 'fp-1',
      itemType: 'FarmerProduct',
      sku: 'INP-002',
      name: 'DAP Fertiliser',
      onHandQuantity: 120,
      reservedQuantity: 0,
      availableQuantity: 120,
      unit: 'bag',
      value: 42000,
      isPartialValue: false,
      status: 'LowStock',
      lastMovementAtUtc: '2026-12-12T09:00:00Z',
      lastMovementReference: 'GRN-120',
    },
  ],
  recentMovements: [
    {
      id: 'mov-1',
      referenceNumber: 'FP-2026-00125',
      itemId: 'com-1',
      commodityId: 'com-1',
      itemType: 'Commodity',
      itemName: 'Paddy Common',
      unit: 'kg',
      movementType: 'StockIn',
      movementLabel: 'Stock IN',
      quantity: 500,
      fromStoreId: null,
      fromStoreName: null,
      toStoreId: 'store-1',
      toStoreName: 'Central Godown',
      godownLabel: 'Central Godown',
      status: 'Posted',
      note: 'Farmer procurement inward',
      sourceType: 'Farmer purchase',
      createdAtUtc: '2026-12-12T10:00:00Z',
    },
  ],
};

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock('./api/inventoryApi', () => ({
  useGetInventoryOverviewQuery: () => ({
    data: mockOverview,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetInventoryCommoditiesQuery: () => ({
    data: mockRegister,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetInventoryMovementsQuery: () => ({
    data: {
      items: mockMovements,
      totalCount: 0,
      pageNumber: 1,
      pageSize: 10,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
      firstItemIndex: 0,
      lastItemIndex: 0,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLazyExportInventoryCommoditiesCsvQuery: () => [vi.fn(), { isFetching: false }],
  useUpdateInventoryCommoditySettingsMutation: () => [vi.fn(), { isLoading: false }],
  useGetInventoryFarmerProductsQuery: () => ({
    data: mockFarmerRegister,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetInventoryFarmerProductDetailQuery: () => ({
    data: mockFarmerDetail,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useUpdateInventoryFarmerProductSettingsMutation: () => [vi.fn(), { isLoading: false }],
  useGetInventoryGodownsQuery: () => ({
    data: mockGodowns,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetInventoryGodownDetailQuery: () => ({
    data: mockGodownDetail,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetInventoryTransferSummaryQuery: () => ({
    data: {
      totalTransfers: 0,
      draftCount: 0,
      pendingCount: 0,
      completedCount: 0,
      partiallyReversedCount: 0,
      reversedCount: 0,
      rejectedCount: 0,
      cancelledCount: 0,
      thisMonthCount: 0,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetInventoryTransferRequestsQuery: () => ({
    data: {
      items: [],
      totalCount: 0,
      pageNumber: 1,
      pageSize: 10,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
      firstItemIndex: 0,
      lastItemIndex: 0,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  usePostStockInMutation: () => [vi.fn(), { isLoading: false }],
  usePostStockOutMutation: () => [vi.fn(), { isLoading: false }],
  useGetInventoryReconciliationQuery: () => ({
    data: {
      fpcId: 'fpc-1',
      generatedAtUtc: '2026-12-24T08:00:00Z',
      isHealthy: true,
      totalChecksRun: 5,
      issueCount: 0,
      issues: [],
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetInventoryLotLineageQuery: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../app/store/hooks', () => ({
  useAppSelector: () => ({
    userId: 'user-1',
    activeRoleCode: 'FpcAdmin',
    permissions: [
      'inventory:view',
      'inventory:create',
      'inventory:update',
      'supplier_procurement:view',
      'store:view',
    ],
  }),
}));

vi.mock('../business-partners/components/lookup/SupplierLookupSelect', () => ({
  SupplierLookupSelect: () => (
    <select aria-label="Supplier" defaultValue="">
      <option value="">Supplier</option>
    </select>
  ),
}));

describe('Inventory module', () => {
  beforeEach(() => {
    navigateMock.mockClear();
  });
  it('nests Overview, Commodity, Farmer Products, and Godowns under the Inventory sidebar parent', () => {
    const groups = NAVIGATION_CONFIG.FpcAdmin.groups;
    const inventoryGroup = groups.find((group) => group.id === 'fpc-inventory-group');
    const parent = inventoryGroup?.items[0];
    expect(parent?.name).toBe('Inventory');
    expect(parent?.path).toBeUndefined();
    expect(parent?.subItems?.map((item) => item.name)).toEqual([
      'Overview',
      'Commodity',
      'Farmer Products',
      'Godowns',
      'Transfers',
    ]);
    expect(findActiveNavigationMatch('/fpc/inventory/transfers', groups)?.subItem?.id).toBe(
      'fpc-inventory-transfers'
    );
    expect(findActiveNavigationMatch('/fpc/inventory', groups)?.subItem?.id).toBe(
      'fpc-inventory-overview'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/commodity', groups)?.subItem?.id).toBe(
      'fpc-inventory-commodity'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/farmer-products', groups)?.subItem?.id).toBe(
      'fpc-inventory-farmer-products'
    );
    expect(findActiveNavigationMatch('/fpc/inventory/godowns', groups)?.subItem?.id).toBe(
      'fpc-inventory-godowns'
    );
  });

  it('renders the Inventory Overview with all seven global inventory tabs (DEC-01)', () => {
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

    const globalTabs = within(screen.getByRole('tablist', { name: 'Inventory sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(globalTabs).toEqual([
      'Overview',
      'Commodity',
      'Farmer products',
      'Godowns',
      'Transfers',
      'Movements',
      'Adjustments',
    ]);
  });

  it('renders Commodity Inventory with 7 global tabs, 7 inner tabs, 6 KPIs and an 11-column register', () => {
    render(
      <MemoryRouter>
        <CommodityInventoryPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Commodity Inventory' })).toBeInTheDocument();

    const globalTabs = within(screen.getByRole('tablist', { name: 'Inventory sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(globalTabs).toEqual([
      'Overview',
      'Commodity',
      'Farmer products',
      'Godowns',
      'Transfers',
      'Movements',
      'Adjustments',
    ]);

    const innerTabs = within(screen.getByRole('tablist', { name: 'Commodity inventory sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(innerTabs).toEqual([
      'Register',
      'Stock IN',
      'Stock OUT',
      'Transfer Movements',
      'Movements',
      'Valuation',
      'Reorder',
    ]);

    const kpiCards = screen
      .getByLabelText('Commodity inventory KPIs')
      .querySelectorAll('.inventory-stat-card');
    expect(kpiCards).toHaveLength(6);

    expect(screen.getByText('Stock by commodity')).toBeInTheDocument();
    expect(screen.getByText('IN vs OUT')).toBeInTheDocument();
    expect(screen.getByText('Godown distribution')).toBeInTheDocument();

    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => (header.textContent ?? '').replace(/[↑↓]/g, '').trim());
    expect(headers).toEqual([
      'Commodity',
      'Code',
      'Godowns',
      'On Hand (kg)',
      'Reserved (kg)',
      'Available (kg)',
      'Valuation Rate (₹/kg)',
      'Stock Value (₹)',
      'Reorder Level (kg)',
      'Status',
      'Actions',
    ]);
    expect(screen.getAllByText('Not configured').length).toBeGreaterThan(0);
  });

  it('renders Farmer Products Inventory with 7 global tabs, 6 KPIs, 3 unit cards, filters, 11-column register and read-only modals', () => {
    render(
      <MemoryRouter>
        <InventoryItemsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Farmer Products Inventory' })).toBeInTheDocument();

    const globalTabs = within(screen.getByRole('tablist', { name: 'Inventory sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(globalTabs).toEqual([
      'Overview',
      'Commodity',
      'Farmer products',
      'Godowns',
      'Transfers',
      'Movements',
      'Adjustments',
    ]);

    const kpiSection = screen.getByLabelText('Farmer products inventory KPIs');
    expect(kpiSection.querySelectorAll('.inventory-stat-card')).toHaveLength(6);
    expect(within(kpiSection).getByText('120 bags')).toBeInTheDocument();
    expect(within(kpiSection).getByText('+1 more unit')).toBeInTheDocument();
    expect(within(kpiSection).getByText('35 bags')).toBeInTheDocument();
    expect(within(kpiSection).getByText('₹38,750')).toBeInTheDocument();
    expect(within(kpiSection).getByText('Partial · 1 unvalued')).toBeInTheDocument();

    expect(screen.getByText('Seeds · kg')).toBeInTheDocument();
    expect(screen.getByText('Inputs · bags')).toBeInTheDocument();
    expect(screen.getByText('Other units')).toBeInTheDocument();

    expect(screen.getByLabelText('Category')).toBeInTheDocument();
    expect(screen.getByLabelText('Godown')).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
    expect(screen.getByLabelText('Supplier')).toBeInTheDocument();
    expect(screen.getByLabelText('Unit')).toBeInTheDocument();
    expect(screen.getByLabelText('Date range')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset filters' })).toBeInTheDocument();

    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => (header.textContent ?? '').trim());
    expect(headers).toEqual([
      'SKU',
      'Product',
      'Category',
      'Available',
      'Reserved',
      'Unit',
      'Purchase value',
      'Reorder',
      'Supplier',
      'Status',
      'Actions',
    ]);

    expect(screen.getByText('GreenGrow +1')).toBeInTheDocument();
    expect(screen.getAllByText('Not configured').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Stock movement' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Supplier receipts' })).toBeInTheDocument();

    // Open View detail modal and confirm Edit settings button is rendered for authorized FpcAdmin
    fireEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);
    expect(screen.getByRole('heading', { name: 'Active batches & purchase cost' })).toBeInTheDocument();
    expect(screen.getByText('BAT-01')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit settings' })).toBeInTheDocument();
  });

  it('renders Godown Management without horizontal InventoryPageTabs, shows unit-separated stock, live pending transfers section, and read-only View Stock modal', () => {
    render(
      <MemoryRouter>
        <GodownManagementPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Godown Management' })).toBeInTheDocument();
    // NO horizontal tab bar on Godown Management (navigation moved to left sidebar).
    expect(screen.queryByRole('tablist', { name: 'Inventory sections' })).not.toBeInTheDocument();

    const kpiSection = screen.getByLabelText('Godown management KPIs');
    expect(kpiSection.querySelectorAll('.inventory-stat-card')).toHaveLength(4);
    expect(within(kpiSection).getByText('Total godowns')).toBeInTheDocument();
    expect(within(kpiSection).getByText('Active godowns')).toBeInTheDocument();
    expect(within(kpiSection).getByText('Pending transfers')).toBeInTheDocument();
    expect(within(kpiSection).getByText('All godowns · awaiting approval')).toBeInTheDocument();
    expect(within(kpiSection).getByText('Not configured')).toBeInTheDocument();

    // Central Godown card keeps Commodity kg & Farmer Product units strictly separate.
    expect(screen.getByText('Central Godown')).toBeInTheDocument();
    expect(screen.getByText('42,100 kg')).toBeInTheDocument();
    expect(screen.getByText(/1,255 bags/)).toBeInTheDocument();
    expect(screen.getByText('+1 more unit')).toBeInTheDocument();
    expect(screen.getByText('18 items · 1 low-stock alert')).toBeInTheDocument();

    // Unconfigured zero-stock inactive card reports honestly.
    expect(screen.getByText('North Annex')).toBeInTheDocument();
    expect(screen.getByText('0 items · reorder not configured')).toBeInTheDocument();

    // Live pending godown transfers section connects to Stock Transfers page.
    expect(screen.getByRole('button', { name: 'Open Stock Transfers' })).toBeInTheDocument();
    expect(
      screen.getByText('No pending godown transfers awaiting approval.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Commodity kg totals and farmer product quantities are shown separately on every godown.'
      )
    ).toBeInTheDocument();

    // Details button is available because the user has inventory:view permission.
    expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(2);

    // View Stock opens dual-domain read-only modal.
    fireEvent.click(screen.getAllByRole('button', { name: 'View Stock' })[0]);
    expect(screen.getByText('Central Godown — Stock')).toBeInTheDocument();
    expect(screen.getByText('Commodity stock (1)')).toBeInTheDocument();
    expect(screen.getByText('Farmer products (2)')).toBeInTheDocument();
  });

  it('renders Godown Detail page with 5 inner tabs (no global 7-tab bar), live transfer history, honest Last audit, and View modals', () => {
    render(
      <MemoryRouter initialEntries={['/fpc/inventory/godowns/store-1']}>
        <Routes>
          <Route path="/fpc/inventory/godowns/:storeId" element={<GodownDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Central Godown' })).toBeInTheDocument();
    // Decision 1 Option A: NO global 7-tab bar.
    expect(screen.queryByRole('tablist', { name: 'Inventory sections' })).not.toBeInTheDocument();
    // Decision 2 Option A: NO Transfer Stock button.
    expect(screen.queryByRole('button', { name: 'Transfer Stock' })).not.toBeInTheDocument();

    const innerTabs = within(screen.getByRole('tablist', { name: 'Godown detail sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(innerTabs).toEqual([
      'Overview',
      'Commodity Stock',
      'Farmer Products Stock',
      'Transfers',
      'Movement History',
    ]);

    const kpiSection = screen.getByLabelText('Godown detail KPIs');
    expect(kpiSection.querySelectorAll('.inventory-stat-card')).toHaveLength(4);
    expect(within(kpiSection).getByText('42,100 kg')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/1,255 bags/)).toBeInTheDocument();
    expect(within(kpiSection).getByText('+1 more unit')).toBeInTheDocument();
    expect(within(kpiSection).getByText('This godown · awaiting approval')).toBeInTheDocument();

    // Decision 3: Last audit displays Not configured (never fake audit date).
    expect(screen.getByText('Godown information')).toBeInTheDocument();
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('Inventory value by type')).toBeInTheDocument();
    expect(screen.getByText('₹12,63,000.00')).toBeInTheDocument();

    // Stock table (9 columns) & Recent movements table (8 columns).
    expect(screen.getByText('Stock stored at Central Godown')).toBeInTheDocument();
    expect(screen.getByText('COM-01')).toBeInTheDocument();
    expect(screen.getByText('INP-002')).toBeInTheDocument();
    expect(screen.getByText('Recent stock movements')).toBeInTheDocument();
    expect(screen.getByText('FP-2026-00125')).toBeInTheDocument();

    // View on Farmer Product opens existing FarmerProductDetailModal (read-only).
    const viewButtons = screen.getAllByRole('button', { name: 'View' });
    fireEvent.click(viewButtons[1]); // DAP Fertiliser row
    expect(screen.getByRole('heading', { name: 'Active batches & purchase cost' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit settings' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // View on Movement opens read-only movement details dialog.
    fireEvent.click(screen.getAllByRole('button', { name: 'View' })[2]);
    expect(screen.getByText('Movement · FP-2026-00125')).toBeInTheDocument();
    expect(screen.getByText('Farmer procurement inward')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Transfers inner tab shows live transfer history state.
    fireEvent.click(screen.getByRole('tab', { name: 'Transfers' }));
    expect(
      screen.getByText(/No stock transfers recorded for this godown/i)
    ).toBeInTheDocument();
  });

  it('routes Godowns links to the Inventory Godowns page from Overview, Commodity, and Farmer Products', () => {
    const overviewView = render(
      <MemoryRouter>
        <InventoryOverviewPage />
      </MemoryRouter>
    );
    const overviewTabs = screen.getByRole('tablist', { name: 'Inventory sections' });
    fireEvent.click(within(overviewTabs).getByRole('tab', { name: 'Godowns' }));
    expect(navigateMock).toHaveBeenCalledWith('/fpc/inventory/godowns');
    navigateMock.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Manage Godowns' }));
    expect(navigateMock).toHaveBeenCalledWith('/fpc/inventory/godowns');
    overviewView.unmount();

    const commodityView = render(
      <MemoryRouter>
        <CommodityInventoryPage />
      </MemoryRouter>
    );
    const commodityTabs = screen.getByRole('tablist', { name: 'Inventory sections' });
    fireEvent.click(within(commodityTabs).getByRole('tab', { name: 'Godowns' }));
    expect(navigateMock).toHaveBeenCalledWith('/fpc/inventory/godowns');
    commodityView.unmount();

    const farmerProductsView = render(
      <MemoryRouter>
        <InventoryItemsPage />
      </MemoryRouter>
    );
    const farmerProductTabs = screen.getByRole('tablist', { name: 'Inventory sections' });
    fireEvent.click(within(farmerProductTabs).getByRole('tab', { name: 'Godowns' }));
    expect(navigateMock).toHaveBeenCalledWith('/fpc/inventory/godowns');
    farmerProductsView.unmount();
  });
});
