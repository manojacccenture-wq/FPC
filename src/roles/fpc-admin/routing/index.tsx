import { Navigate, type RouteObject } from 'react-router-dom';
import { FpcAdminLayout } from '../layout/FpcAdminLayout';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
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
  ],
};
export default fpcAdminRoutes;
