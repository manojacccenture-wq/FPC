import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAppSelector } from '../../app/store/hooks';
import { hasAnyPermission } from './permissions';

export interface PermissionGuardProps {
  requiredPermissions: ReadonlyArray<string>;
  matchAll?: boolean;
  fallbackUrl?: string;
  fallback?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Permission-aware route and action guard checking `currentUser.permissions`.
 * Mirrors RoleGuard semantics while enabling read-only views (e.g. TsfAdmin with view permission).
 */
export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  requiredPermissions,
  matchAll = false,
  fallbackUrl,
  fallback = null,
  children,
}) => {
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const authorized = hasAnyPermission(currentUser, requiredPermissions, matchAll);

  if (!authorized) {
    if (fallbackUrl) {
      return <Navigate to={fallbackUrl} replace />;
    }
    return <>{fallback}</>;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default PermissionGuard;
