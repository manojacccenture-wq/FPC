export interface GetVillagesByDistrictArgs {
  districtCode: number;
  page?: number;
  pageSize?: number;
  search?: string;
}

export const LOCATION_ENDPOINTS = {
  STATES: '/locations/states',
  DISTRICTS_BY_STATE: (stateCode: number) => `/locations/states/${stateCode}/districts`,
  VILLAGES_BY_DISTRICT: ({ districtCode, page = 1, pageSize = 50, search }: GetVillagesByDistrictArgs) => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    if (search && search.trim()) {
      params.set('search', search.trim());
    }
    return `/locations/districts/${districtCode}/villages?${params.toString()}`;
  },
} as const;
