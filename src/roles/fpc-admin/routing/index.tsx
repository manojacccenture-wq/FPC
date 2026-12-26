import { Navigate, type RouteObject } from 'react-router-dom';
import { FpcAdminLayout } from '../layout/FpcAdminLayout';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { PermissionGuard } from '../../../shared/guards/PermissionGuard';
import { RouteErrorBoundary } from '../../../shared/components/RouteErrorBoundary';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

const FpcAdminDashboardPage = lazyWithRetry(
  () => import('../features/dashboard/pages/FpcAdminDashboardPage'),
  'FpcAdminDashboardPage'
);
const FpcSelfRegistrationPage = lazyWithRetry(
  () => import('../features/registration/pages/FpcSelfRegistrationPage'),
  'FpcSelfRegistrationPage'
);
const FarmersPage = lazyWithRetry(
  () => import('../features/farmers/pages/FarmersPage'),
  'FarmersPage'
);
const FarmerWizardPage = lazyWithRetry(
  () => import('../features/farmers/pages/FarmerWizardPage'),
  'FarmerWizardPage'
);
const FarmerAcknowledgementPage = lazyWithRetry(
  () => import('../features/farmers/pages/FarmerAcknowledgementPage'),
  'FarmerAcknowledgementPage'
);
const SurveysPage = lazyWithRetry(
  () => import('../features/farmer-surveys/pages/SurveysPage'),
  'SurveysPage'
);
const SurveyWizardPage = lazyWithRetry(
  () => import('../features/farmer-surveys/pages/SurveyWizardPage'),
  'SurveyWizardPage'
);
const ShareholdersPage = lazyWithRetry(
  () => import('../features/shareholders/pages/ShareholdersPage'),
  'ShareholdersPage'
);
const ShareholderWizardPage = lazyWithRetry(
  () => import('../features/shareholders/pages/ShareholderWizardPage'),
  'ShareholderWizardPage'
);
const ShareholderReceiptPage = lazyWithRetry(
  () => import('../features/shareholders/pages/ShareholderReceiptPage'),
  'ShareholderReceiptPage'
);
const ShareholderCertificatePage = lazyWithRetry(
  () => import('../features/shareholders/pages/ShareholderCertificatePage'),
  'ShareholderCertificatePage'
);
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
const BuyersPage = lazyWithRetry(
  () => import('../features/business-partners/pages/BuyersPage'),
  'BuyersPage'
);
const BuyerFormPage = lazyWithRetry(
  () => import('../features/business-partners/pages/BuyerFormPage'),
  'BuyerFormPage'
);
const BuyerProfilePage = lazyWithRetry(
  () => import('../features/business-partners/pages/BuyerProfilePage'),
  'BuyerProfilePage'
);
const SuppliersPage = lazyWithRetry(
  () => import('../features/business-partners/pages/SuppliersPage'),
  'SuppliersPage'
);
const SupplierFormPage = lazyWithRetry(
  () => import('../features/business-partners/pages/SupplierFormPage'),
  'SupplierFormPage'
);
const SupplierProfilePage = lazyWithRetry(
  () => import('../features/business-partners/pages/SupplierProfilePage'),
  'SupplierProfilePage'
);
const ProducePurchasePage = lazyWithRetry(
  () => import('../../../features/procurement/pages/ProducePurchasePage'),
  'ProducePurchasePage'
);
const ProcurementApprovalsPage = lazyWithRetry(
  () => import('../../../features/procurement/pages/ProcurementApprovalsPage'),
  'ProcurementApprovalsPage'
);
const FarmerFinancePage = lazyWithRetry(
  () => import('../../../features/procurement/pages/FarmerFinancePage'),
  'FarmerFinancePage'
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

export const fpcAdminRoutes: RouteObject = {
  path: 'fpc',
  element: (
    <RoleGuard allowedRoles={['FpcAdmin', 'TsfAdmin']} fallbackUrl="/admin/onboard">
      <FpcAdminLayout />
    </RoleGuard>
  ),
  errorElement: <RouteErrorBoundary />,
  children: [
    {
      index: true,
      element: <Navigate to="dashboard" replace />,
    },
    {
      path: 'dashboard',
      element: <FpcAdminDashboardPage />,
    },
    {
      path: 'register',
      element: <FpcSelfRegistrationPage />,
    },
    {
      path: 'farmers',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <FarmersPage />
        </RoleGuard>
      ),
    },
    {
      path: 'farmers/:id',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <FarmerWizardPage />
        </RoleGuard>
      ),
    },
    {
      path: 'farmers/:id/acknowledgement',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <FarmerAcknowledgementPage />
        </RoleGuard>
      ),
    },
    {
      path: 'surveys',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SurveysPage />
        </RoleGuard>
      ),
    },
    {
      path: 'surveys/:surveyId',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SurveyWizardPage />
        </RoleGuard>
      ),
    },
    {
      path: 'shareholders',
      element: <ShareholdersPage />,
    },
    {
      path: 'shareholders/:id',
      element: <ShareholderWizardPage />,
    },
    {
      path: 'shareholders/:id/receipt',
      element: <ShareholderReceiptPage />,
    },
    {
      path: 'shareholders/:id/certificate',
      element: <ShareholderCertificatePage />,
    },
    {
      path: 'stores',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <StoreManagementPage />
        </RoleGuard>
      ),
    },
    {
      path: 'stores/new',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <CreateStorePage />
        </RoleGuard>
      ),
    },
    {
      path: 'stores/:storeId',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <StoreDetailsPage />
        </RoleGuard>
      ),
    },
    {
      path: 'stores/:storeId/edit',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <CreateStorePage />
        </RoleGuard>
      ),
    },
    {
      path: 'inventory',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <InventoryOverviewPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'inventory/commodity',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <CommodityInventoryPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'inventory/farmer-products',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <InventoryItemsPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'inventory/godowns',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <GodownManagementPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'inventory/godowns/:storeId',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <GodownDetailPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'inventory/transfers',
      element: (
        <PermissionGuard
          requiredPermissions={['inventory:view']}
          fallbackUrl="/fpc/dashboard"
        >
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
    {
      path: 'buyers',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <BuyersPage />
        </RoleGuard>
      ),
    },
    {
      path: 'buyers/new',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <BuyerFormPage />
        </RoleGuard>
      ),
    },
    {
      path: 'buyers/:buyerId',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <BuyerProfilePage />
        </RoleGuard>
      ),
    },
    {
      path: 'buyers/:buyerId/edit',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <BuyerFormPage />
        </RoleGuard>
      ),
    },
    {
      path: 'suppliers',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SuppliersPage />
        </RoleGuard>
      ),
    },
    {
      path: 'suppliers/new',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SupplierFormPage />
        </RoleGuard>
      ),
    },
    {
      path: 'suppliers/:supplierId',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SupplierProfilePage />
        </RoleGuard>
      ),
    },
    {
      path: 'suppliers/:supplierId/edit',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SupplierFormPage />
        </RoleGuard>
      ),
    },
    {
      path: 'procurement',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <ProcurementApprovalsPage />
        </RoleGuard>
      ),
    },
    {
      path: 'procurement/new',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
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
        <PermissionGuard
          requiredPermissions={['farmer_sale:view']}
          fallbackUrl="/fpc/dashboard"
        >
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
        <PermissionGuard
          requiredPermissions={['farmer_sale:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <FarmerPurchaseHistoryPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'procurement/farmer-orders/manage',
      element: (
        <PermissionGuard
          requiredPermissions={['farmer_sale:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <FarmerPricingAndApprovalsPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'procurement/farmer-orders/reversals/:reversalId',
      element: (
        <PermissionGuard
          requiredPermissions={['farmer_sale:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <FarmerReversalVoucherPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'procurement/farmer-orders/:id/confirmation',
      element: (
        <PermissionGuard
          requiredPermissions={['farmer_sale:view']}
          fallbackUrl="/fpc/dashboard"
        >
          <FarmerPurchaseConfirmationPage />
        </PermissionGuard>
      ),
    },
    {
      path: 'farmers/:farmerId/finance',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <FarmerFinancePage />
        </RoleGuard>
      ),
    },
    {
      path: 'sales/orders/new',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <EnterProduceSalePage />
        </RoleGuard>
      ),
    },
    {
      path: 'sales/orders/:orderId/review',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <ReviewBuyerOrderPage />
        </RoleGuard>
      ),
    },
    {
      path: 'sales/orders/:orderId/document',
      element: (
        <RoleGuard allowedRoles={['FpcAdmin']} fallbackUrl="/fpc/dashboard">
          <SalesOrderDocumentPage />
        </RoleGuard>
      ),
    },
  ],
};
export default fpcAdminRoutes;
