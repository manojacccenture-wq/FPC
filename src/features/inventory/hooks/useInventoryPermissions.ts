import { useAppSelector } from '../../../app/store/hooks';
import { hasAnyPermission } from '../../../shared/guards/permissions';

export function useInventoryPermissions() {
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const isTsfAdmin = currentUser?.activeRoleCode === 'TsfAdmin';
  const canView = hasAnyPermission(currentUser, ['inventory:view']);
  const canCreate = hasAnyPermission(currentUser, ['inventory:create']) && !isTsfAdmin;
  const canUpdate = hasAnyPermission(currentUser, ['inventory:update']) && !isTsfAdmin;
  const canApprove = hasAnyPermission(currentUser, ['inventory:approve']) && !isTsfAdmin;
  const canEditPolicy =
    !isTsfAdmin && hasAnyPermission(currentUser, ['fpc:update', 'inventory:approve'], true);
  const canViewSupplierReceipts = hasAnyPermission(currentUser, ['supplier_procurement:view']);

  return {
    currentUser,
    isTsfAdmin,
    canView,
    canCreate,
    canUpdate,
    canApprove,
    canEditPolicy,
    canViewSupplierReceipts,
  };
}
