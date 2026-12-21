import { FPC_ADMIN_HOME_TOUR } from '../configs/fpcAdminHomeTour';
import { TSF_ADMIN_HOME_TOUR } from '../configs/tsfAdminHomeTour';
import type { TourDefinition, TourStep } from '../types/tour.types';

export const TOUR_CATALOG: Record<'FpcAdmin' | 'TsfAdmin', TourDefinition> = {
  FpcAdmin: FPC_ADMIN_HOME_TOUR,
  TsfAdmin: TSF_ADMIN_HOME_TOUR,
};

export function getTourDefinitionForRole(role: string | null | undefined): TourDefinition | null {
  if (role === 'FpcAdmin') return TOUR_CATALOG.FpcAdmin;
  if (role === 'TsfAdmin') return TOUR_CATALOG.TsfAdmin;
  return null;
}

export function filterStepsForUser(
  definition: TourDefinition,
  role: string | null | undefined,
  permissions: string[] | null | undefined
): TourStep[] {
  const permSet = new Set((permissions ?? []).map((p) => p.trim().toLowerCase()));
  return definition.steps.filter((step) => {
    if (step.roles && step.roles.length > 0) {
      if (!role || !step.roles.includes(role as 'FpcAdmin' | 'TsfAdmin')) {
        return false;
      }
    }
    if (step.anyPermissions && step.anyPermissions.length > 0) {
      const hasAny = step.anyPermissions.some((p) => permSet.has(p.trim().toLowerCase()));
      if (!hasAny) {
        return false;
      }
    }
    return true;
  });
}
