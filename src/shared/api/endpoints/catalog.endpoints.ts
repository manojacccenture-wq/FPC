import { buildUrl, encodeSegment } from '../utils/urlBuilder';
import type { PaginationParams } from '../../types/pagination.types';

export interface GetCommoditiesPagedArgs extends PaginationParams {
  search?: string;
  sectorId?: string;
  activityId?: string;
  itemKind?: string;
  isActive?: boolean;
}

export interface GetActivitiesPagedArgs extends PaginationParams {
  search?: string;
  sectorId?: string;
  role?: string;
  isActive?: boolean;
}

export interface GetTaxConfigsPagedArgs extends PaginationParams {
  search?: string;
  isActive?: boolean;
}

/**
 * Master Business Catalog API Endpoints.
 * Aligned with ASP.NET Core CatalogController (api/v1/catalog).
 */
export const CATALOG_ENDPOINTS = {
  ACTIVE_CATALOG: '/catalog/fpc-business-activities',
  COMMODITIES_PAGED: (args?: GetCommoditiesPagedArgs | void) =>
    buildUrl('/catalog/commodities/paged', args as Record<string, unknown>),
  ACTIVITIES_PAGED: (args?: GetActivitiesPagedArgs | void) =>
    buildUrl('/catalog/activities/paged', args as Record<string, unknown>),
  TAX_CONFIGS_PAGED: (args?: GetTaxConfigsPagedArgs | void) =>
    buildUrl('/catalog/tax-configs/paged', args as Record<string, unknown>),
  TAX_CONFIGS: '/catalog/tax-configs',
  TAX_CONFIG_BY_ID: (id: string) => `/catalog/tax-configs/${encodeSegment(id)}`,
  TAX_CONFIG_STATUS: (id: string) => `/catalog/tax-configs/${encodeSegment(id)}/status`,
  COMMODITIES: '/catalog/commodities',
  COMMODITY_BY_ID: (id: string) => `/catalog/commodities/${encodeSegment(id)}`,
  ACTIVITIES: '/catalog/activities',
  ACTIVITY_BY_ID: (id: string) => `/catalog/activities/${encodeSegment(id)}`,
} as const;
