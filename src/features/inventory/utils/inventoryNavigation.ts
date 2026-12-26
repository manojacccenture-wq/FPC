import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import type { InventoryTabKey } from '../components/InventoryPageTabs';

export function getInventoryTabRoute(key: InventoryTabKey): string | null {
  switch (key) {
    case 'overview':
      return INVENTORY_ROUTES.overview;
    case 'commodity':
      return INVENTORY_ROUTES.commodity;
    case 'farmer-products':
      return INVENTORY_ROUTES.farmerProducts;
    case 'godowns':
      return INVENTORY_ROUTES.godowns;
    case 'transfers':
      return INVENTORY_ROUTES.transfers;
    default:
      return null;
  }
}
