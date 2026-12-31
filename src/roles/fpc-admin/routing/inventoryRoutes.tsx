import type { RouteObject } from 'react-router-dom';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { PermissionGuard } from '../../../shared/guards/PermissionGuard';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

const StoreManagementPage = lazyWithRetry(
  () => import('../features/stores/pages/StoreManagementPage'),
  'StoreManagementPage'
);
const CreateStorePage = lazyWithRetry(
  () => import('../features/stores/pages/CreateStorePage'),
  'CreateStorePage'
);
const StoreDetailsPage = lazyWithRetry(
  () => import('../features/stores/pages/StoreDetailsPage'),
  'StoreDetailsPage'
);
const InventoryOverviewPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/InventoryOverviewPage'),
  'InventoryOverviewPage'
);
const CommodityInventoryPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/CommodityInventoryPage'),
  'CommodityInventoryPage'
);
const InventoryItemsPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/InventoryItemsPage'),
  'InventoryItemsPage'
);
const GodownManagementPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/GodownManagementPage'),
  'GodownManagementPage'
);
const GodownDetailPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/GodownDetailPage'),
  'GodownDetailPage'
);
const StockTransfersPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/StockTransfersPage'),
  'StockTransfersPage'
);
const CreateStockTransferPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/CreateStockTransferPage'),
  'CreateStockTransferPage'
);
const StockTransferDetailPage = lazyWithRetry(
  () => import('../../../features/inventory/pages/StockTransferDetailPage'),
  'StockTransferDetailPage'
);

export const inventoryRoutes: RouteObject[] = [
  {
    path: 'stores',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <StoreManagementPage />
      </RoleGuard>
    ),
  },
  {
    path: 'stores/new',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <CreateStorePage />
      </RoleGuard>
    ),
  },
  {
    path: 'stores/:storeId',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <StoreDetailsPage />
      </RoleGuard>
    ),
  },
  {
    path: 'stores/:storeId/edit',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <CreateStorePage />
      </RoleGuard>
    ),
  },
  {
    path: 'inventory',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <InventoryOverviewPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/commodity',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <CommodityInventoryPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/farmer-products',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <InventoryItemsPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/godowns',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <GodownManagementPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/godowns/:storeId',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <GodownDetailPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/transfers',
    element: (
      <PermissionGuard requiredPermissions={['inventory:view']} fallbackUrl="/fpc/dashboard">
        <StockTransfersPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/transfers/new',
    element: (
      <PermissionGuard
        requiredPermissions={['inventory:create']}
        fallbackUrl="/fpc/inventory/transfers"
      >
        <CreateStockTransferPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/transfers/:id/edit',
    element: (
      <PermissionGuard
        requiredPermissions={['inventory:update']}
        fallbackUrl="/fpc/inventory/transfers"
      >
        <CreateStockTransferPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'inventory/transfers/:id',
    element: (
      <PermissionGuard
        requiredPermissions={['inventory:view']}
        fallbackUrl="/fpc/inventory/transfers"
      >
        <StockTransferDetailPage />
      </PermissionGuard>
    ),
  },
];
