import type {
  InventoryCommodityRegisterDto,
  InventoryCommodityRowDto,
  InventoryCommoditySummaryDto,
  InventoryItemDto,
  InventoryItemType,
  InventoryMovementDto,
  InventoryMovementKind,
} from '../../../inventory/types/inventory.types';
import { DEMO_FPC_ID, DEMO_TS } from '../demoFixtures';
import { state } from './demoState';
import { pageResult } from './demoResponse';
import { includesText, queryText } from './demoRequest';

export interface DemoInventoryStock {
  storeId: string;
  quantityOnHand: number;
  reservedQuantity: number;
}

export interface DemoCommodityInventory {
  commodityId: string;
  code: string;
  name: string;
  unit: string;
  valuationRatePerKg: number | null;
  reorderLevelKg: number | null;
  stocks: DemoInventoryStock[];
}

export interface DemoFarmerProductInventory {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  isActive: boolean;
  stocks: DemoInventoryStock[];
}

export interface DemoInventoryState {
  commodities: DemoCommodityInventory[];
  farmerProducts: DemoFarmerProductInventory[];
  movements: InventoryMovementDto[];
  nextNumber: number;
}

export function demoInvStore(storeId: string): { storeName: string; storeCode: string } {
  const store = state.stores.find((s) => s.id === storeId);
  return {
    storeName: store?.storeName ?? 'Sample Godown (Demo)',
    storeCode: store?.storeCode ?? 'DEMO-STR-00',
  };
}

export function demoInvStock(
  storeId: string,
  quantityOnHand: number,
  reservedQuantity = 0
): DemoInventoryStock {
  return { storeId, quantityOnHand, reservedQuantity };
}

function demoInvCommodity(
  commodityId: string,
  code: string,
  name: string,
  unit: string,
  valuationRatePerKg: number | null,
  reorderLevelKg: number | null,
  stocks: DemoInventoryStock[]
): DemoCommodityInventory {
  return { commodityId, code, name, unit, valuationRatePerKg, reorderLevelKg, stocks };
}

function demoInvFarmerProduct(
  id: string,
  code: string,
  name: string,
  category: string,
  unit: string,
  stocks: DemoInventoryStock[]
): DemoFarmerProductInventory {
  return { id, code, name, category, unit, isActive: true, stocks };
}

export function demoInvMovement(
  id: string,
  referenceNumber: string,
  commodityId: string,
  itemType: InventoryItemType,
  itemName: string,
  unit: string,
  movementType: InventoryMovementKind,
  quantity: number,
  godownLabel: string,
  note: string | null,
  createdAtUtc: string,
  sourceType: string,
  fromStoreId: string | null = null,
  toStoreId: string | null = null
): InventoryMovementDto {
  const movementLabel =
    movementType === 'StockIn' ? 'Stock IN' : movementType === 'StockOut' ? 'Stock OUT' : 'Transfer';
  return {
    id,
    referenceNumber,
    itemId: commodityId,
    commodityId,
    itemType,
    itemName,
    unit,
    movementType,
    movementLabel,
    quantity,
    fromStoreId,
    fromStoreName: fromStoreId ? demoInvStore(fromStoreId).storeName : null,
    toStoreId,
    toStoreName: toStoreId ? demoInvStore(toStoreId).storeName : null,
    godownLabel,
    status: 'Posted',
    note,
    sourceType,
    createdAtUtc,
  };
}

function createInitialDemoInventoryState(): DemoInventoryState {
  const commodities: DemoCommodityInventory[] = [
    demoInvCommodity('demo-inv-com-1', 'COM-001', 'Paddy', 'kg', 33, 5000, [
      demoInvStock('demo-store-1', 42100, 1200),
    ]),
    demoInvCommodity('demo-inv-com-2', 'COM-002', 'Grade A', 'kg', 30, 2000, [
      demoInvStock('demo-store-2', 19000),
    ]),
    demoInvCommodity('demo-inv-com-3', 'COM-003', 'Maize', 'kg', 20, 1000, [
      demoInvStock('demo-store-3', 7850),
    ]),
    demoInvCommodity('demo-inv-com-4', 'COM-004', 'Arhar', 'kg', 26.2, 1000, [
      demoInvStock('demo-store-2', 850),
      demoInvStock('demo-store-3', 2650),
    ]),
    demoInvCommodity('demo-inv-com-5', 'COM-005', 'Ragi', 'kg', 20, 1000, [
      demoInvStock('demo-store-3', 2400),
    ]),
    demoInvCommodity('demo-inv-com-6', 'COM-006', 'Mustard', 'kg', 25, 3000, [
      demoInvStock('demo-store-3', 2100),
    ]),
  ];

  const farmerProducts: DemoFarmerProductInventory[] = [
    demoInvFarmerProduct('demo-inv-fp-1', 'FRP-001', 'Paddy seed', 'Seeds', 'kg', [
      demoInvStock('demo-store-1', 500),
      demoInvStock('demo-store-2', 275),
    ]),
    demoInvFarmerProduct('demo-inv-fp-2', 'FRP-002', 'Maize seed', 'Seeds', 'kg', [
      demoInvStock('demo-store-1', 59),
    ]),
    demoInvFarmerProduct('demo-inv-fp-3', 'FRP-003', 'Urea', 'Fertiliser', 'bags', [
      demoInvStock('demo-store-1', 401),
    ]),
    demoInvFarmerProduct('demo-inv-fp-4', 'FRP-004', 'DAP', 'Fertiliser', 'bags', [
      demoInvStock('demo-store-2', 120),
    ]),
    demoInvFarmerProduct('demo-inv-fp-5', 'FRP-005', 'Compost', 'Organic', 'bags', [
      demoInvStock('demo-store-1', 258),
    ]),
    demoInvFarmerProduct('demo-inv-fp-6', 'FRP-006', 'Neem oil', 'Pesticide', 'litre', [
      demoInvStock('demo-store-2', 40),
    ]),
    demoInvFarmerProduct('demo-inv-fp-7', 'FRP-007', 'Bio pesticide', 'Pesticide', 'litre', [
      demoInvStock('demo-store-2', 25),
    ]),
    demoInvFarmerProduct('demo-inv-fp-8', 'FRP-008', 'Hand sprayer', 'Equipment', 'piece', [
      demoInvStock('demo-store-3', 12),
    ]),
    demoInvFarmerProduct('demo-inv-fp-9', 'FRP-009', 'Hand tools', 'Equipment', 'piece', [
      demoInvStock('demo-store-3', 30),
    ]),
    demoInvFarmerProduct('demo-inv-fp-10', 'FRP-010', 'Seed kit', 'Kits', 'kit', [
      demoInvStock('demo-store-2', 20),
    ]),
    demoInvFarmerProduct('demo-inv-fp-11', 'FRP-011', 'Nutrient pack', 'Nutrition', 'pack', [
      demoInvStock('demo-store-3', 15),
    ]),
    demoInvFarmerProduct('demo-inv-fp-12', 'FRP-012', 'Micronutrient', 'Nutrition', 'pack', [
      demoInvStock('demo-store-3', 10),
    ]),
  ];

  const movements: InventoryMovementDto[] = [
    demoInvMovement(
      'demo-inv-mov-1',
      'FP-2026-00125',
      'demo-inv-com-1',
      'Commodity',
      'Paddy',
      'kg',
      'StockIn',
      500,
      'Central',
      'Sample farmer purchase inward',
      DEMO_TS,
      'Produce Purchase',
      null,
      'demo-store-1'
    ),
    demoInvMovement(
      'demo-inv-mov-2',
      'SO-2026-00045',
      'demo-inv-com-1',
      'Commodity',
      'Paddy',
      'kg',
      'StockOut',
      200,
      'North',
      'Sample sales order dispatch',
      DEMO_TS,
      'Sales Dispatch',
      'demo-store-2',
      null
    ),
    demoInvMovement(
      'demo-inv-mov-3',
      'GRN-2026-00120',
      'demo-inv-fp-3',
      'FarmerProduct',
      'Urea',
      'bags',
      'StockIn',
      97,
      'Central',
      'Sample goods receipt inward',
      DEMO_TS,
      'Goods Receipt',
      null,
      'demo-store-1'
    ),
  ];

  return { commodities, farmerProducts, movements, nextNumber: 1 };
}

export function demoCommodityTotals(item: DemoCommodityInventory): {
  onHand: number;
  reserved: number;
  available: number;
  godownCount: number;
} {
  const onHand = item.stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);
  const reserved = item.stocks.reduce((sum, stock) => sum + stock.reservedQuantity, 0);
  return {
    onHand,
    reserved,
    available: onHand - reserved,
    godownCount: item.stocks.filter(
      (stock) => stock.quantityOnHand > 0 || stock.reservedQuantity > 0
    ).length,
  };
}

export function toDemoCommodityRow(item: DemoCommodityInventory): InventoryCommodityRowDto {
  const totals = demoCommodityTotals(item);
  const isOutOfStock = totals.onHand <= 0;
  const isLowStock =
    totals.onHand > 0 && item.reorderLevelKg != null && totals.available <= item.reorderLevelKg;
  return {
    commodityId: item.commodityId,
    fpcId: DEMO_FPC_ID,
    fpcName: 'Sample FPC (Demo)',
    code: item.code,
    name: item.name,
    unit: item.unit,
    godownCount: totals.godownCount,
    onHandQuantity: totals.onHand,
    reservedQuantity: totals.reserved,
    availableQuantity: totals.available,
    valuationRatePerKg: item.valuationRatePerKg,
    stockValue:
      item.valuationRatePerKg == null ? null : totals.onHand * item.valuationRatePerKg,
    reorderLevelKg: item.reorderLevelKg,
    isOutOfStock,
    isLowStock,
    stockStatus: isOutOfStock ? 'OutOfStock' : isLowStock ? 'LowStock' : 'InStock',
    settingsUpdatedAtUtc: null,
  };
}

function buildDemoCommodityRows(query: URLSearchParams): InventoryCommodityRowDto[] {
  const search = queryText(query, 'search');
  const storeId = queryText(query, 'storeId');
  const stockStatus = queryText(query, 'stockStatus').toLowerCase();
  const sortBy = queryText(query, 'sortBy').toLowerCase();
  const sortDescending =
    queryText(query, 'sortDirection').toLowerCase() === 'desc' ||
    (!queryText(query, 'sortDirection') && queryText(query, 'sortDescending') === 'true');

  let rows = demoInventory.commodities.map(toDemoCommodityRow);

  if (search) {
    rows = rows.filter(
      (row) => includesText(row.name, search) || includesText(row.code, search)
    );
  }
  if (storeId) {
    const storeIds = new Set(
      demoInventory.commodities
        .filter((item) =>
          item.stocks.some(
            (stock) =>
              stock.storeId === storeId &&
              (stock.quantityOnHand > 0 || stock.reservedQuantity > 0)
          )
        )
        .map((item) => item.commodityId)
    );
    rows = rows.filter((row) => storeIds.has(row.commodityId));
  }
  if (stockStatus && stockStatus !== 'all') {
    if (stockStatus === 'instock') rows = rows.filter((row) => row.stockStatus === 'InStock');
    else if (stockStatus === 'lowstock') rows = rows.filter((row) => row.stockStatus === 'LowStock');
    else if (stockStatus === 'outofstock') rows = rows.filter((row) => row.stockStatus === 'OutOfStock');
    else if (stockStatus === 'reordernotconfigured') {
      rows = rows.filter((row) => row.reorderLevelKg == null);
    }
  }

  const statusRank = (row: InventoryCommodityRowDto) =>
    row.stockStatus === 'OutOfStock' ? 0 : row.stockStatus === 'LowStock' ? 1 : 2;
  const valueFor = (row: InventoryCommodityRowDto): string | number => {
    switch (sortBy) {
      case 'code':
        return row.code.toLowerCase();
      case 'godowns':
      case 'godowncount':
        return row.godownCount;
      case 'onhand':
        return row.onHandQuantity;
      case 'reserved':
        return row.reservedQuantity;
      case 'available':
        return row.availableQuantity;
      case 'valuationrate':
        return row.valuationRatePerKg ?? -1;
      case 'stockvalue':
        return row.stockValue ?? -1;
      case 'reorderlevel':
        return row.reorderLevelKg ?? -1;
      case 'status':
        return statusRank(row);
      default:
        return row.name.toLowerCase();
    }
  };

  rows.sort((a, b) => {
    const av = valueFor(a);
    const bv = valueFor(b);
    const diff =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
    return sortDescending ? -diff : diff;
  });

  return rows;
}

export function summarizeDemoCommodities(rows: InventoryCommodityRowDto[]): InventoryCommoditySummaryDto {
  const valuationConfiguredCount = rows.filter((row) => row.valuationRatePerKg != null).length;
  const valuationNotConfiguredCount = rows.length - valuationConfiguredCount;
  return {
    totalCommodities: rows.length,
    totalOnHandKg: rows.reduce((sum, row) => sum + row.onHandQuantity, 0),
    totalReservedKg: rows.reduce((sum, row) => sum + row.reservedQuantity, 0),
    totalAvailableKg: rows.reduce((sum, row) => sum + row.availableQuantity, 0),
    inStockCount: rows.filter((row) => row.stockStatus === 'InStock').length,
    lowStockCount: rows.filter((row) => row.stockStatus === 'LowStock').length,
    outOfStockCount: rows.filter((row) => row.stockStatus === 'OutOfStock').length,
    valuationConfiguredCount,
    valuationNotConfiguredCount,
    valuationPartial: valuationConfiguredCount > 0 && valuationNotConfiguredCount > 0,
    totalStockValue: rows.reduce((sum, row) => sum + (row.stockValue ?? 0), 0),
    reorderConfiguredCount: rows.filter((row) => row.reorderLevelKg != null).length,
    reorderNotConfiguredCount: rows.filter((row) => row.reorderLevelKg == null).length,
  };
}

export function buildDemoCommodityRegister(query: URLSearchParams): InventoryCommodityRegisterDto {
  const filteredRows = buildDemoCommodityRows(query);
  const paged = pageResult(filteredRows, query, 10);
  const summary = summarizeDemoCommodities(filteredRows);
  return { ...paged, summary };
}

export function toDemoInventoryItemDto(
  item: DemoCommodityInventory | DemoFarmerProductInventory,
  itemType: InventoryItemType
): InventoryItemDto {
  const isCommodity = itemType === 'Commodity';
  const totals = isCommodity
    ? demoCommodityTotals(item as DemoCommodityInventory)
    : (() => {
        const stocks = (item as DemoFarmerProductInventory).stocks;
        const onHand = stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);
        const reserved = stocks.reduce((sum, stock) => sum + stock.reservedQuantity, 0);
        return { onHand, reserved, available: onHand - reserved };
      })();
  const commodity = isCommodity ? (item as DemoCommodityInventory) : null;
  const valuationRatePerKg = commodity?.valuationRatePerKg ?? null;
  const reorderLevelKg = commodity?.reorderLevelKg ?? null;
  const isOutOfStock = totals.onHand <= 0;
  const isLowStock =
    totals.onHand > 0 && reorderLevelKg != null && totals.available <= reorderLevelKg;
  return {
    id: commodity ? commodity.commodityId : (item as DemoFarmerProductInventory).id,
    fpcId: DEMO_FPC_ID,
    itemType,
    code: item.code,
    name: item.name,
    category: commodity ? 'Produce' : (item as DemoFarmerProductInventory).category,
    unit: item.unit,
    quantityOnHand: totals.onHand,
    reservedQuantity: totals.reserved,
    availableQuantity: totals.available,
    valuationRatePerKg,
    stockValue: valuationRatePerKg == null ? null : totals.onHand * valuationRatePerKg,
    reorderLevelKg,
    isLowStock,
    isOutOfStock,
    isActive: commodity ? true : (item as DemoFarmerProductInventory).isActive,
    stocks: item.stocks.map((stock) => {
      const info = demoInvStore(stock.storeId);
      return {
        storeId: stock.storeId,
        storeName: info.storeName,
        storeCode: info.storeCode,
        quantityOnHand: stock.quantityOnHand,
        reservedQuantity: stock.reservedQuantity,
        availableQuantity: stock.quantityOnHand - stock.reservedQuantity,
      };
    }),
    createdAtUtc: DEMO_TS,
    lastModifiedAtUtc: DEMO_TS,
  };
}

export function demoInventoryNextRef(prefix: string): string {
  const number = demoInventory.nextNumber++;
  return `${prefix}-2026-${String(number).padStart(4, '0')}`;
}

function demoCsvCell(value: string | number | null): string {
  if (value == null) return 'Not configured';
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function buildDemoCommodityCsv(query: URLSearchParams): string {
  const rows = buildDemoCommodityRows(query);
  const header = [
    'Commodity',
    'Code',
    'Godowns',
    'On Hand (kg)',
    'Reserved (kg)',
    'Available (kg)',
    'Valuation Rate (INR/kg)',
    'Stock Value (INR)',
    'Reorder Level (kg)',
    'Status',
  ];
  const lines = rows.map((row) => [
    demoCsvCell(row.name),
    demoCsvCell(row.code),
    demoCsvCell(row.godownCount),
    demoCsvCell(row.onHandQuantity),
    demoCsvCell(row.reservedQuantity),
    demoCsvCell(row.availableQuantity),
    demoCsvCell(row.valuationRatePerKg),
    demoCsvCell(row.stockValue),
    demoCsvCell(row.reorderLevelKg),
    demoCsvCell(row.isOutOfStock ? 'OutOfStock' : row.isLowStock ? 'LowStock' : 'InStock'),
  ]);
  return [header.map((cell) => demoCsvCell(cell)).join(','), ...lines.map((line) => line.join(','))].join(
    '\n'
  );
}

export let demoInventory: DemoInventoryState = createInitialDemoInventoryState();

export function resetDemoInventoryState(): void {
  demoInventory = createInitialDemoInventoryState();
}
