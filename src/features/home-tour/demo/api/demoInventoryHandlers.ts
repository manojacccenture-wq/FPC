import type { DemoResult, ParsedRequest } from './demoApiTypes';
import type { InventoryItemDto, InventoryMovementKind, InventoryOverviewDto } from '../../../inventory/types/inventory.types';
import { DEMO_FPC_ID } from '../demoFixtures';
import { state } from './demoState';
import { fail, ok, pageResult } from './demoResponse';
import { includesText, queryText, toNumber, toStringValue } from './demoRequest';
import {
  buildDemoCommodityCsv,
  buildDemoCommodityRegister,
  demoInventory,
  demoInventoryNextRef,
  demoInvMovement,
  demoInvStock,
  demoInvStore,
  summarizeDemoCommodities,
  toDemoCommodityRow,
  toDemoInventoryItemDto,
  type DemoFarmerProductInventory,
  type DemoInventoryStock,
} from './demoInventoryState';

export function handleInventory(req: ParsedRequest): DemoResult | null {
  const { method, path, query, body } = req;
  let m: RegExpMatchArray | null;

  if (method === 'GET' && path === '/inventory/overview') {
    const days = toNumber(queryText(query, 'days'), 7);
    const commodityItems = demoInventory.commodities;
    const commodityRows = commodityItems.map(toDemoCommodityRow);
    const summary = summarizeDemoCommodities(commodityRows);
    const farmerItems = demoInventory.farmerProducts;
    const farmerQty = (item: DemoFarmerProductInventory) =>
      item.stocks.reduce((sum, stock) => sum + stock.quantityOnHand, 0);

    const unitBuckets = new Map<
      string,
      { total: number; items: { commodityId: string; name: string; quantity: number; unit: string }[] }
    >();
    for (const item of farmerItems) {
      const normalized = item.unit.toLowerCase();
      const bucket =
        ['kg', 'kgs', 'kilogram', 'kilograms'].includes(normalized)
          ? 'KG'
          : ['bag', 'bags'].includes(normalized)
            ? 'BAGS'
            : 'OTHER UNITS';
      const current = unitBuckets.get(bucket) ?? { total: 0, items: [] };
      current.total += farmerQty(item);
      current.items.push({
        commodityId: item.id,
        name: item.name,
        quantity: farmerQty(item),
        unit: item.unit,
      });
      unitBuckets.set(bucket, current);
    }

    const trendLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const trendIn = [650, 780, 520, 890, 710, 760, 600];
    const trendOut = [320, 450, 380, 500, 330, 420, 340];
    const trendDates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      return date.toISOString().slice(0, 10);
    });

    const storeIds = ['demo-store-1', 'demo-store-2', 'demo-store-3'];
    const godownDistribution = storeIds.map((storeId) => {
      const store = demoInvStore(storeId);
      const commodityQuantity = commodityItems.reduce((sum, item) => {
        const stock = item.stocks.find((s) => s.storeId === storeId);
        return sum + (stock?.quantityOnHand ?? 0);
      }, 0);
      const farmerProductQuantity = farmerItems.reduce((sum, item) => {
        const stock = item.stocks.find((s) => s.storeId === storeId);
        return sum + (stock?.quantityOnHand ?? 0);
      }, 0);
      return {
        storeId,
        storeName: store.storeName,
        commodityQuantity,
        commodityUnit: 'kg',
        farmerProductQuantity,
        farmerProductUnit: 'units',
      };
    });

    const activeReservationCount = commodityItems.reduce(
      (count, item) => count + item.stocks.filter((stock) => stock.reservedQuantity > 0).length,
      0
    );

    const overview: InventoryOverviewDto = {
      totalCommodityItems: summary.totalCommodities,
      totalCommodityQuantity: summary.totalOnHandKg,
      commodityUnit: 'kg',
      lowStockCommodityCount: summary.lowStockCount,
      totalFarmerProducts: farmerItems.length,
      lowStockFarmerProductCount: 0,
      farmerProductLowStockConfigured: false,
      totalGodowns: Math.max(3, state.stores.length),
      activeGodowns: Math.max(3, state.stores.length),
      activeReservationCount,
      totalReservedQuantity: summary.totalReservedKg,
      commodityInventoryValue: summary.valuationConfiguredCount === 0 ? null : summary.totalStockValue,
      commodityValuationPartial: summary.valuationPartial,
      unconfiguredCommodityValuationCount: summary.valuationNotConfiguredCount,
      farmerProductInventoryValue: null,
      stockInTodayQuantity: 2500,
      stockOutTodayQuantity: 1200,
      todayUnit: 'kg',
      farmerProductUnit: 'bags',
      farmerProductStockInTodayQuantity: 120,
      farmerProductStockOutTodayQuantity: 35,
      commodityDistribution: commodityRows
        .slice()
        .sort((a, b) => b.onHandQuantity - a.onHandQuantity)
        .map((row) => ({
          commodityId: row.commodityId,
          name: row.name,
          quantity: row.onHandQuantity,
          unit: row.unit,
        })),
      farmerProductsByUnit: Array.from(unitBuckets.entries()).map(([unit, value]) => ({
        unit,
        totalQuantity: value.total,
        items: value.items,
      })),
      movementTrend: trendLabels.map((label, index) => ({
        date: trendDates[index],
        label,
        inQuantity: trendIn[index],
        outQuantity: trendOut[index],
      })),
      godownDistribution,
      recentOperations: demoInventory.movements.slice(0, 8),
      selectedDays: days,
    };
    return ok(overview);
  }

  if (method === 'GET' && path === '/inventory/commodities') {
    return ok(buildDemoCommodityRegister(query));
  }

  if (method === 'GET' && path === '/inventory/commodities/export') {
    return { data: buildDemoCommodityCsv(query) };
  }

  if ((m = path.match(/^\/inventory\/commodities\/([^/]+)\/settings$/)) && method === 'PUT') {
    const commodity = demoInventory.commodities.find((item) => item.commodityId === m![1]);
    if (!commodity) return fail(404, 'Sample demo commodity not found.');
    const parseSetting = (value: unknown): number | null => {
      if (value === null || value === undefined || value === '') return null;
      return toNumber(value, 0);
    };
    const valuationRatePerKg = parseSetting(body.valuationRatePerKg);
    const reorderLevelKg = parseSetting(body.reorderLevelKg);
    if (valuationRatePerKg != null && (valuationRatePerKg < 0 || !Number.isFinite(valuationRatePerKg))) {
      return fail(400, 'Valuation rate must be zero or greater.');
    }
    if (reorderLevelKg != null && (reorderLevelKg < 0 || !Number.isFinite(reorderLevelKg))) {
      return fail(400, 'Reorder level must be zero or greater.');
    }
    commodity.valuationRatePerKg = valuationRatePerKg;
    commodity.reorderLevelKg = reorderLevelKg;
    return ok({
      commodityId: commodity.commodityId,
      fpcId: DEMO_FPC_ID,
      commodityCode: commodity.code,
      commodityName: commodity.name,
      valuationRatePerKg: commodity.valuationRatePerKg,
      reorderLevelKg: commodity.reorderLevelKg,
      lastModifiedAtUtc: new Date().toISOString(),
      lastModifiedByUserId: null,
    });
  }

  if (method === 'GET' && path === '/inventory/items') {
    const itemType = queryText(query, 'itemType');
    const search = queryText(query, 'search');
    const storeId = queryText(query, 'storeId');
    const isActive = queryText(query, 'isActive');
    let items: InventoryItemDto[] = [
      ...(itemType === 'Commodity' || !itemType
        ? demoInventory.commodities.map((item) => toDemoInventoryItemDto(item, 'Commodity'))
        : []),
      ...(itemType === 'FarmerProduct' || !itemType
        ? demoInventory.farmerProducts.map((item) => toDemoInventoryItemDto(item, 'FarmerProduct'))
        : []),
    ];
    if (itemType) items = items.filter((item) => item.itemType === itemType);
    if (search) {
      items = items.filter((item) =>
        [item.name, item.code, item.category, item.unit].some((value) => includesText(value, search))
      );
    }
    if (storeId) {
      items = items.filter((item) =>
        item.stocks.some((stock) => stock.storeId === storeId && stock.quantityOnHand > 0)
      );
    }
    if (isActive === 'true') items = items.filter((item) => item.isActive);
    if (isActive === 'false') items = items.filter((item) => !item.isActive);
    return ok(pageResult(items, query, 10));
  }

  if (method === 'GET' && path === '/inventory/movements') {
    const search = queryText(query, 'search');
    const itemType = queryText(query, 'itemType');
    const itemId = queryText(query, 'itemId');
    const storeId = queryText(query, 'storeId');
    const movementType = queryText(query, 'movementType');
    let items = demoInventory.movements.slice();
    if (search) {
      items = items.filter((movement) =>
        [movement.referenceNumber, movement.itemName].some((value) => includesText(value, search))
      );
    }
    if (itemType) items = items.filter((movement) => movement.itemType === itemType);
    if (itemId) items = items.filter((movement) => movement.itemId === itemId);
    if (movementType) items = items.filter((movement) => movement.movementType === movementType);
    if (storeId) {
      items = items.filter(
        (movement) => movement.fromStoreId === storeId || movement.toStoreId === storeId
      );
    }
    return ok(pageResult(items, query, 10));
  }

  const postManualMovement = (
    movementType: InventoryMovementKind,
    prefix: string,
    sourceType: string
  ): DemoResult | null => {
    const commodity = demoInventory.commodities.find(
      (item) => item.commodityId === toStringValue(body.commodityId)
    );
    if (!commodity) return fail(404, 'Sample demo commodity not found.');
    const quantity = toNumber(body.quantityKg, 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return fail(400, 'Quantity must be greater than zero.');
    }

    const findOrCreateStock = (storeId: string): DemoInventoryStock => {
      let stock = commodity.stocks.find((entry) => entry.storeId === storeId);
      if (!stock) {
        stock = demoInvStock(storeId, 0, 0);
        commodity.stocks.push(stock);
      }
      return stock;
    };

    let fromStoreId: string | null = null;
    let toStoreId: string | null = null;
    let godownLabel: string;

    if (movementType === 'StockIn') {
      toStoreId = toStringValue(body.storeId);
      if (!toStoreId) return fail(400, 'Select a godown.');
      findOrCreateStock(toStoreId).quantityOnHand += quantity;
      godownLabel = demoInvStore(toStoreId).storeName;
    } else if (movementType === 'StockOut') {
      fromStoreId = toStringValue(body.storeId);
      if (!fromStoreId) return fail(400, 'Select a godown.');
      const stock = commodity.stocks.find((entry) => entry.storeId === fromStoreId);
      if (!stock || stock.quantityOnHand - stock.reservedQuantity < quantity) {
        return fail(409, 'Insufficient unreserved stock in the selected godown.');
      }
      stock.quantityOnHand -= quantity;
      godownLabel = demoInvStore(fromStoreId).storeName;
    } else {
      fromStoreId = toStringValue(body.fromStoreId);
      toStoreId = toStringValue(body.toStoreId);
      if (!fromStoreId || !toStoreId) return fail(400, 'Select both godowns.');
      if (fromStoreId === toStoreId) {
        return fail(400, 'Source and destination godown must be different.');
      }
      const fromStock = commodity.stocks.find((entry) => entry.storeId === fromStoreId);
      if (!fromStock || fromStock.quantityOnHand - fromStock.reservedQuantity < quantity) {
        return fail(409, 'Insufficient unreserved stock in the source godown.');
      }
      fromStock.quantityOnHand -= quantity;
      findOrCreateStock(toStoreId).quantityOnHand += quantity;
      godownLabel = `${demoInvStore(fromStoreId).storeName} → ${demoInvStore(toStoreId).storeName}`;
    }

    const movement = demoInvMovement(
      `demo-inv-mov-${Date.now()}`,
      demoInventoryNextRef(prefix),
      commodity.commodityId,
      'Commodity',
      commodity.name,
      commodity.unit,
      movementType,
      quantity,
      godownLabel,
      toStringValue(body.remarks) || null,
      new Date().toISOString(),
      sourceType,
      fromStoreId,
      toStoreId
    );
    demoInventory.movements.unshift(movement);
    return ok(movement, 'Sample demo stock movement posted in memory.');
  };

  if (method === 'POST' && path === '/inventory/stock-in') {
    return postManualMovement('StockIn', 'STIN', 'Manual Stock IN');
  }
  if (method === 'POST' && path === '/inventory/stock-out') {
    return postManualMovement('StockOut', 'STOUT', 'Manual Stock OUT');
  }
  // Demo-mode-only handler for guided tour in-memory simulations; production uses /inventory/transfers/requests workflow endpoints.
  if (method === 'POST' && path === '/inventory/transfers') {
    return postManualMovement('Transfer', 'TRF', 'Manual Stock Transfer');
  }

  return null;
}
