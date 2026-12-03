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
  ],
};
export default fpcAdminRoutes;
