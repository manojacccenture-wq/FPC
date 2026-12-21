import type { FarmerDto } from '../../../shared/api/endpoints/farmers.endpoints';

const CLICKABLE_FARMER_STATUSES = new Set(['approved', 'active']);

/**
 * Only Farmers in Approved or Active status may open their detailed profile
 * via table row click. Backend `ApprovalStatus` currently emits Draft,
 * Submitted, Approved, Rejected, and OnHold; `active` is matched defensively.
 */
export function canOpenFarmerProfile(farmer: Pick<FarmerDto, 'status'>): boolean {
  return CLICKABLE_FARMER_STATUSES.has((farmer.status ?? '').trim().toLowerCase());
}
