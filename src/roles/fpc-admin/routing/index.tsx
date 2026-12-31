import { Navigate, type RouteObject } from 'react-router-dom';
import { FpcAdminLayout } from '../layout/FpcAdminLayout';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { RouteErrorBoundary } from '../../../shared/components/RouteErrorBoundary';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';
import { memberRoutes } from './memberRoutes';
import { inventoryRoutes } from './inventoryRoutes';
import { partnerRoutes } from './partnerRoutes';
import { commercialRoutes } from './commercialRoutes';

const FpcAdminDashboardPage = lazyWithRetry(
  () => import('../features/dashboard/pages/FpcAdminDashboardPage'),
  'FpcAdminDashboardPage'
);
const FpcSelfRegistrationPage = lazyWithRetry(
  () => import('../features/registration/pages/FpcSelfRegistrationPage'),
  'FpcSelfRegistrationPage'
);

export const fpcAdminRoutes: RouteObject = {
  path: 'fpc',
  element: (
    <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN, AUTH_ROLES.TSF_ADMIN]} fallbackUrl="/admin/onboard">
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
    ...memberRoutes,
    ...inventoryRoutes,
    ...partnerRoutes,
    ...commercialRoutes,
  ],
};

export default fpcAdminRoutes;
