import type { FarmerDto } from '../../../shared/api/endpoints/farmers.endpoints';

export interface FarmerFilters {
  search: string;
  statusFilter: string;
  villageFilter: string;
}

export interface FarmerDeletionTargets {
  optionATarget: FarmerDto | null;
  optionBTarget: FarmerDto | null;
}
