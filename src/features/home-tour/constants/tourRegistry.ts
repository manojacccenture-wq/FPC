import { FPC_ADMIN_HOME_TOUR } from '../configs/fpcAdminHomeTour';
import { TSF_ADMIN_HOME_TOUR } from '../configs/tsfAdminHomeTour';
import { FPC_FEATURE_TOURS } from '../configs/features/fpcFeatureTours';
import { INNER_FEATURE_TOURS } from '../configs/features/innerFeatureTours';
import { TSF_FEATURE_TOURS } from '../configs/features/tsfFeatureTours';
import { FLOW03_SUPPLIER_PROCUREMENT_DEMO_TOUR } from '../demo/flow03/flow03DemoTour';
import type { TourDefinition, TourId } from '../types/tour.types';

export const ALL_REGISTERED_TOURS: ReadonlyArray<TourDefinition> = [
  FPC_ADMIN_HOME_TOUR,
  TSF_ADMIN_HOME_TOUR,
  ...FPC_FEATURE_TOURS,
  ...INNER_FEATURE_TOURS,
  FLOW03_SUPPLIER_PROCUREMENT_DEMO_TOUR,
  ...TSF_FEATURE_TOURS,
];

export const TOUR_REGISTRY: Readonly<Record<TourId, TourDefinition>> = Object.fromEntries(
  ALL_REGISTERED_TOURS.map((tour) => [tour.id, tour])
) as Record<TourId, TourDefinition>;

/** Top-level Feature & Workflow Tours surfaced inside Header -> Help -> Feature Tours. */
export const FEATURE_DEMO_TOURS: ReadonlyArray<TourDefinition> = [
  ...FPC_FEATURE_TOURS,
  FLOW03_SUPPLIER_PROCUREMENT_DEMO_TOUR,
  ...TSF_FEATURE_TOURS,
];

export function getTourById(tourId: TourId | null | undefined): TourDefinition | null {
  if (!tourId) return null;
  return TOUR_REGISTRY[tourId] ?? null;
}

export function getAvailableFeatureTours(
  role: string | null | undefined,
  permissions: string[] | null | undefined
): TourDefinition[] {
  if (!role) return [];
  const permSet = new Set((permissions ?? []).map((p) => p.trim().toLowerCase()));
  return FEATURE_DEMO_TOURS.filter((tour) => {
    if (tour.allowedRoles && tour.allowedRoles.length > 0) {
      if (!tour.allowedRoles.includes(role as 'FpcAdmin' | 'TsfAdmin')) {
        return false;
      }
    }
    if (tour.anyPermissions && tour.anyPermissions.length > 0) {
      return tour.anyPermissions.some((p) => permSet.has(p.trim().toLowerCase()));
    }
    return true;
  });
}
