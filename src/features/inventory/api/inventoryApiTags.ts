import { TAG_TYPES } from '../../../app/api/tagTypes';

export const STOCK_TAG = TAG_TYPES.Stock;

export const stockTag = (id: string) => ({ type: STOCK_TAG, id });

export const inventoryOverviewTag = stockTag('INVENTORY_OVERVIEW');
export const inventoryCommoditiesTag = stockTag('INVENTORY_COMMODITIES');
export const inventoryFarmerProductsTag = stockTag('INVENTORY_FARMER_PRODUCTS');
export const inventoryGodownsTag = stockTag('INVENTORY_GODOWNS');
export const inventoryMovementsTag = stockTag('INVENTORY_MOVEMENTS');
export const inventoryTransfersTag = stockTag('INVENTORY_TRANSFERS');
export const inventoryTransferSummaryTag = stockTag('INVENTORY_TRANSFER_SUMMARY');

export const inventoryStockMutationInvalidates = [
  inventoryOverviewTag,
  inventoryCommoditiesTag,
  inventoryFarmerProductsTag,
  inventoryGodownsTag,
  inventoryMovementsTag,
];

export const inventoryTransferPostingInvalidates = [
  ...inventoryStockMutationInvalidates,
  inventoryTransfersTag,
  inventoryTransferSummaryTag,
];
