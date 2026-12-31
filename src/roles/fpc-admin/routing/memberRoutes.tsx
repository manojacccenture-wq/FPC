import type { RouteObject } from 'react-router-dom';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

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
const FarmerFinancePage = lazyWithRetry(
  () => import('../../../features/procurement/pages/FarmerFinancePage'),
  'FarmerFinancePage'
);

export const memberRoutes: RouteObject[] = [
  {
    path: 'farmers',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <FarmersPage />
      </RoleGuard>
    ),
  },
  {
    path: 'farmers/:id',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <FarmerWizardPage />
      </RoleGuard>
    ),
  },
  {
    path: 'farmers/:id/acknowledgement',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <FarmerAcknowledgementPage />
      </RoleGuard>
    ),
  },
  {
    path: 'farmers/:farmerId/finance',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <FarmerFinancePage />
      </RoleGuard>
    ),
  },
  {
    path: 'surveys',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SurveysPage />
      </RoleGuard>
    ),
  },
  {
    path: 'surveys/:surveyId',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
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
];
