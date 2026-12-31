import type { RouteObject } from 'react-router-dom';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { PermissionGuard } from '../../../shared/guards/PermissionGuard';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

const ProducePurchasePage = lazyWithRetry(
  () => import('../../../features/procurement/pages/ProducePurchasePage'),
  'ProducePurchasePage'
);
const ProcurementApprovalsPage = lazyWithRetry(
  () => import('../../../features/procurement/pages/ProcurementApprovalsPage'),
  'ProcurementApprovalsPage'
);
const EnterProduceSalePage = lazyWithRetry(
  () => import('../../../features/sales/pages/EnterProduceSalePage'),
  'EnterProduceSalePage'
);
const ReviewBuyerOrderPage = lazyWithRetry(
  () => import('../../../features/sales/pages/ReviewBuyerOrderPage'),
  'ReviewBuyerOrderPage'
);
const SalesOrderDocumentPage = lazyWithRetry(
  () => import('../../../features/sales/pages/SalesOrderDocumentPage'),
  'SalesOrderDocumentPage'
);
const PurchaseCataloguePage = lazyWithRetry(
  () => import('../features/supplier-procurement/pages/PurchaseCataloguePage'),
  'PurchaseCataloguePage'
);
const ManageInputCataloguePage = lazyWithRetry(
  () => import('../features/supplier-procurement/pages/ManageInputCataloguePage'),
  'ManageInputCataloguePage'
);
const PurchaseOrderCheckoutPage = lazyWithRetry(
  () => import('../features/supplier-procurement/pages/PurchaseOrderCheckoutPage'),
  'PurchaseOrderCheckoutPage'
);
const PurchaseOrderDocumentPage = lazyWithRetry(
  () => import('../features/supplier-procurement/pages/PurchaseOrderDocumentPage'),
  'PurchaseOrderDocumentPage'
);
const PurchaseOrdersPage = lazyWithRetry(
  () => import('../features/supplier-procurement/pages/PurchaseOrdersPage'),
  'PurchaseOrdersPage'
);
const FarmerCataloguePage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerCataloguePage'),
  'FarmerCataloguePage'
);
const FarmerPurchaseReviewPage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerPurchaseReviewPage'),
  'FarmerPurchaseReviewPage'
);
const FarmerPurchaseConfirmationPage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerPurchaseConfirmationPage'),
  'FarmerPurchaseConfirmationPage'
);
const FarmerPurchaseHistoryPage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerPurchaseHistoryPage'),
  'FarmerPurchaseHistoryPage'
);
const FarmerReversalVoucherPage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerReversalVoucherPage'),
  'FarmerReversalVoucherPage'
);
const FarmerPricingAndApprovalsPage = lazyWithRetry(
  () => import('../features/farmer-purchases/pages/FarmerPricingAndApprovalsPage'),
  'FarmerPricingAndApprovalsPage'
);

export const commercialRoutes: RouteObject[] = [
  {
    path: 'procurement',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <ProcurementApprovalsPage />
      </RoleGuard>
    ),
  },
  {
    path: 'procurement/new',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <ProducePurchasePage />
      </RoleGuard>
    ),
  },
  {
    path: 'procurement/input-catalogue',
    element: (
      <PermissionGuard
        requiredPermissions={['supplier_procurement:view']}
        fallbackUrl="/fpc/dashboard"
      >
        <PurchaseCataloguePage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/input-catalogue/manage',
    element: (
      <PermissionGuard
        requiredPermissions={['supplier_procurement:create']}
        fallbackUrl="/fpc/procurement/input-catalogue"
      >
        <ManageInputCataloguePage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/input-catalogue/checkout',
    element: (
      <PermissionGuard
        requiredPermissions={['supplier_procurement:create']}
        fallbackUrl="/fpc/procurement/input-catalogue"
      >
        <PurchaseOrderCheckoutPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/purchase-orders',
    element: (
      <PermissionGuard
        requiredPermissions={['supplier_procurement:view']}
        fallbackUrl="/fpc/dashboard"
      >
        <PurchaseOrdersPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/purchase-orders/:poId',
    element: (
      <PermissionGuard
        requiredPermissions={['supplier_procurement:view']}
        fallbackUrl="/fpc/dashboard"
      >
        <PurchaseOrderDocumentPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders',
    element: (
      <PermissionGuard requiredPermissions={['farmer_sale:view']} fallbackUrl="/fpc/dashboard">
        <FarmerCataloguePage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders/review',
    element: (
      <PermissionGuard
        requiredPermissions={['farmer_sale:create']}
        fallbackUrl="/fpc/procurement/farmer-orders"
      >
        <FarmerPurchaseReviewPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders/history',
    element: (
      <PermissionGuard requiredPermissions={['farmer_sale:view']} fallbackUrl="/fpc/dashboard">
        <FarmerPurchaseHistoryPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders/manage',
    element: (
      <PermissionGuard requiredPermissions={['farmer_sale:view']} fallbackUrl="/fpc/dashboard">
        <FarmerPricingAndApprovalsPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders/reversals/:reversalId',
    element: (
      <PermissionGuard requiredPermissions={['farmer_sale:view']} fallbackUrl="/fpc/dashboard">
        <FarmerReversalVoucherPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'procurement/farmer-orders/:id/confirmation',
    element: (
      <PermissionGuard requiredPermissions={['farmer_sale:view']} fallbackUrl="/fpc/dashboard">
        <FarmerPurchaseConfirmationPage />
      </PermissionGuard>
    ),
  },
  {
    path: 'sales/orders/new',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <EnterProduceSalePage />
      </RoleGuard>
    ),
  },
  {
    path: 'sales/orders/:orderId/review',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <ReviewBuyerOrderPage />
      </RoleGuard>
    ),
  },
  {
    path: 'sales/orders/:orderId/document',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SalesOrderDocumentPage />
      </RoleGuard>
    ),
  },
];
