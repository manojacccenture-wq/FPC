import { useAppSelector } from '../../app/store/hooks';
import type { CurrentUserProfile } from '../../features/auth/slices/authSlice';

export function hasAnyPermission(
  user: CurrentUserProfile | null | undefined,
  requiredPermissions: ReadonlyArray<string>,
  matchAll = false
): boolean {
  if (!user || requiredPermissions.length === 0) {
    return false;
  }

  const userPerms = new Set(user.permissions ?? []);
  return matchAll
    ? requiredPermissions.every((perm) => userPerms.has(perm))
    : requiredPermissions.some((perm) => userPerms.has(perm));
}

export function useHasPermission(requiredPermission: string): boolean {
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  return hasAnyPermission(currentUser, [requiredPermission]);
}
