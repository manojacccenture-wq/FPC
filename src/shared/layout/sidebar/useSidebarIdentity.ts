import { useMemo } from 'react';
import { AUTH_ROLES } from '../../config/appConfig';
import { useAppSelector } from '../../../app/store/hooks';
import { useGetFpcsQuery } from '../../../features/fpc/api/fpcApi';
import { NAVIGATION_CONFIG } from '../navigation.config';
import type { NavigationRole } from '../navigation.types';

export function useSidebarIdentity() {
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId);
  const activeRole = useAppSelector((state) => state.auth.activeRole);

  // Server-authoritative role configuration — never defaults blindly to TsfAdmin
  const normalizedRole: NavigationRole | null =
    activeRole === AUTH_ROLES.TSF_ADMIN || activeRole === AUTH_ROLES.FPC_ADMIN ? activeRole : null;
  const roleConfig = normalizedRole ? NAVIGATION_CONFIG[normalizedRole] : null;

  // Dynamic backend pending verification query for TSF Admin approvals badge
  const { data: fpcs = [] } = useGetFpcsQuery(undefined, {
    skip: activeRole !== AUTH_ROLES.TSF_ADMIN,
  });
  const pendingApprovalsCount = useMemo(() => {
    if (activeRole !== AUTH_ROLES.TSF_ADMIN || !fpcs) return 0;
    return fpcs.filter((f) => f.statusLabel === 'Pending Review').length;
  }, [activeRole, fpcs]);

  const currentActiveFpcId = activeFpcId || currentUser?.activeFpcId;
  const activeMembership = useMemo(
    () => currentUser?.memberships?.find((m) => m.fpcId === currentActiveFpcId),
    [currentUser?.memberships, currentActiveFpcId]
  );

  const brandTitle = useMemo(() => {
    if (currentUser?.workspaceTitle) return currentUser.workspaceTitle;
    if (roleConfig?.branding.brandTitle) return roleConfig.branding.brandTitle;
    if (activeRole === AUTH_ROLES.TSF_ADMIN) return 'TSF Administration';
    if (activeRole === AUTH_ROLES.FPC_ADMIN) return 'FPC Portal';
    return 'Portal';
  }, [currentUser, roleConfig, activeRole]);

  const brandSubtitle = useMemo(() => {
    if (activeRole === AUTH_ROLES.TSF_ADMIN) {
      if (currentActiveFpcId || currentUser?.activeFpcName) {
        return (
          currentUser?.activeFpcName ||
          activeMembership?.fpcName ||
          currentUser?.organizationName ||
          'Active Workspace'
        );
      }
      return (
        currentUser?.organizationName ||
        roleConfig?.branding.defaultOrganization ||
        'Tata Steel Foundation'
      );
    }

    return (
      currentUser?.activeFpcName ||
      activeMembership?.fpcName ||
      currentUser?.organizationName ||
      'No Active Organization'
    );
  }, [
    activeRole,
    currentActiveFpcId,
    currentUser?.activeFpcName,
    currentUser?.organizationName,
    activeMembership?.fpcName,
    roleConfig?.branding.defaultOrganization,
  ]);

  const activeFpcLogoUrl = useMemo(
    () => activeMembership?.logoUrl || currentUser?.activeFpcLogoUrl || null,
    [activeMembership?.logoUrl, currentUser?.activeFpcLogoUrl]
  );

  const displayName = currentUser?.fullName?.trim() || '';

  const displayRole = useMemo(() => {
    if (activeMembership?.roleName) return activeMembership.roleName;
    if (activeRole === AUTH_ROLES.TSF_ADMIN) return 'TSF Central Admin';
    if (activeRole === AUTH_ROLES.FPC_ADMIN) return 'FPC Administrator';
    return currentUser?.activeRoleCode || '';
  }, [activeMembership?.roleName, activeRole, currentUser?.activeRoleCode]);

  const userInitials = useMemo(() => {
    if (!displayName) return '--';
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [displayName]);

  return {
    currentUser,
    normalizedRole,
    roleConfig,
    brandTitle,
    brandSubtitle,
    activeFpcLogoUrl,
    displayName,
    displayRole,
    userInitials,
    pendingApprovalsCount,
  };
}
