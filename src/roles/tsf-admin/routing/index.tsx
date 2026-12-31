import { Navigate, type RouteObject } from 'react-router-dom';
import { TsfAdminLayout } from '../layout/TsfAdminLayout';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { RouteErrorBoundary } from '../../../shared/components/RouteErrorBoundary';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

const TsfAdminDashboardPage = lazyWithRetry(
  () => import('../features/dashboard/pages/TsfAdminDashboardPage'),
  'TsfAdminDashboardPage'
);
const OnboardNewFpcPage = lazyWithRetry(
  () => import('../features/fpc-management/pages/OnboardNewFpcPage'),
  'OnboardNewFpcPage'
);
const FpcInviteDetailsPage = lazyWithRetry(
  () => import('../features/fpc-management/pages/FpcInviteDetailsPage'),
  'FpcInviteDetailsPage'
);
const AllFpcsPage = lazyWithRetry(
  () => import('../features/fpc-management/pages/AllFpcsPage'),
  'AllFpcsPage'
);
const PendingApprovalsPage = lazyWithRetry(
  () => import('../features/fpc-management/pages/PendingApprovalsPage'),
  'PendingApprovalsPage'
);
const MonitoringPage = lazyWithRetry(
  () => import('../features/monitoring/pages/MonitoringPage'),
  'MonitoringPage'
);
const NetworkDataPage = lazyWithRetry(
  () => import('../features/network-data/pages/NetworkDataPage'),
  'NetworkDataPage'
);
const AnalyticsMisPage = lazyWithRetry(
  () => import('../features/analytics/pages/AnalyticsMisPage'),
  'AnalyticsMisPage'
);
const GalleryPage = lazyWithRetry(
  () => import('../features/gallery/pages/GalleryPage'),
  'GalleryPage'
);
const AdministrationPage = lazyWithRetry(
  () => import('../features/administration/pages/AdministrationPage'),
  'AdministrationPage'
);
const CatalogManagementPage = lazyWithRetry(
  () => import('../features/catalog/pages/CatalogManagementPage'),
  'CatalogManagementPage'
);
const StoreManagementPage = lazyWithRetry(
  () => import('../../fpc-admin/features/stores/pages/StoreManagementPage'),
  'TsfStoreManagementPage'
);
const StoreDetailsPage = lazyWithRetry(
  () => import('../../fpc-admin/features/stores/pages/StoreDetailsPage'),
  'TsfStoreDetailsPage'
);
const BuyersPage = lazyWithRetry(
  () => import('../../fpc-admin/features/business-partners/pages/BuyersPage'),
  'TsfBuyersPage'
);
const BuyerProfilePage = lazyWithRetry(
  () => import('../../fpc-admin/features/business-partners/pages/BuyerProfilePage'),
  'TsfBuyerProfilePage'
);
const SuppliersPage = lazyWithRetry(
  () => import('../../fpc-admin/features/business-partners/pages/SuppliersPage'),
  'TsfSuppliersPage'
);
const SupplierProfilePage = lazyWithRetry(
  () => import('../../fpc-admin/features/business-partners/pages/SupplierProfilePage'),
  'TsfSupplierProfilePage'
);

export const tsfAdminRoutes: RouteObject = {
  path: 'admin',
  element: (
    <RoleGuard allowedRoles={[AUTH_ROLES.TSF_ADMIN]} fallbackUrl="/fpc/dashboard">
      <TsfAdminLayout />
    </RoleGuard>
  ),
  errorElement: <RouteErrorBoundary />,
  children: [
    {
      index: true,
      element: <Navigate to="onboard" replace />,
    },
    {
      path: 'onboard',
      element: <OnboardNewFpcPage />,
    },
    {
      path: 'onboard/:id',
      element: <FpcInviteDetailsPage />,
    },
    {
      path: 'dashboard',
      element: <TsfAdminDashboardPage />,
    },
    {
      path: 'all-fpcs',
      element: <AllFpcsPage />,
    },
    {
      path: 'pending-approvals',
      element: <PendingApprovalsPage />,
    },
    {
      path: 'monitoring',
      element: <MonitoringPage />,
    },
    {
      path: 'network-data',
      element: <NetworkDataPage />,
    },
    {
      path: 'analytics',
      element: <AnalyticsMisPage />,
    },
    {
      path: 'gallery',
      element: <GalleryPage />,
    },
    {
      path: 'administration',
      element: <AdministrationPage />,
    },
    {
      path: 'catalog',
      element: <CatalogManagementPage />,
    },
    {
      path: 'stores',
      element: <StoreManagementPage readOnly basePath="/admin/stores" />,
    },
    {
      path: 'stores/:storeId',
      element: <StoreDetailsPage readOnly basePath="/admin/stores" />,
    },
    {
      path: 'buyers',
      element: <BuyersPage readOnly basePath="/admin/buyers" />,
    },
    {
      path: 'buyers/:buyerId',
      element: <BuyerProfilePage readOnly basePath="/admin/buyers" />,
    },
    {
      path: 'suppliers',
      element: <SuppliersPage readOnly basePath="/admin/suppliers" />,
    },
    {
      path: 'suppliers/:supplierId',
      element: <SupplierProfilePage readOnly basePath="/admin/suppliers" />,
    },
  ],
};
export default tsfAdminRoutes;
