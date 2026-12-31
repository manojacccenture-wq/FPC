import type { RouteObject } from 'react-router-dom';
import { AUTH_ROLES } from '../../../shared/config/appConfig';
import { RoleGuard } from '../../../shared/guards/RoleGuard';
import { lazyWithRetry } from '../../../shared/utils/lazyWithRetry';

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

export const partnerRoutes: RouteObject[] = [
  {
    path: 'buyers',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <BuyersPage />
      </RoleGuard>
    ),
  },
  {
    path: 'buyers/new',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <BuyerFormPage />
      </RoleGuard>
    ),
  },
  {
    path: 'buyers/:buyerId',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <BuyerProfilePage />
      </RoleGuard>
    ),
  },
  {
    path: 'buyers/:buyerId/edit',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <BuyerFormPage />
      </RoleGuard>
    ),
  },
  {
    path: 'suppliers',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SuppliersPage />
      </RoleGuard>
    ),
  },
  {
    path: 'suppliers/new',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SupplierFormPage />
      </RoleGuard>
    ),
  },
  {
    path: 'suppliers/:supplierId',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SupplierProfilePage />
      </RoleGuard>
    ),
  },
  {
    path: 'suppliers/:supplierId/edit',
    element: (
      <RoleGuard allowedRoles={[AUTH_ROLES.FPC_ADMIN]} fallbackUrl="/fpc/dashboard">
        <SupplierFormPage />
      </RoleGuard>
    ),
  },
];
