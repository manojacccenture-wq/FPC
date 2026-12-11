import { useMemo } from 'react';
import type { SelectOption } from '../../../shared/components';
import {
  useGetDistrictsByStateQuery,
  useGetStatesQuery,
} from '../api/locationsApi';

export interface UseLgdStateDistrictOptionsParams {
  stateCode?: number | null;
  districtCode?: number | null;
  stateNameFallback?: string | null;
  districtNameFallback?: string | null;
}

export function useLgdStateDistrictOptions({
  stateCode,
  districtCode,
  stateNameFallback,
  districtNameFallback,
}: UseLgdStateDistrictOptionsParams) {
  const { data: statesData = [], isLoading: isStatesLoading } = useGetStatesQuery();

  const effectiveStateCode = useMemo(() => {
    if (typeof stateCode === 'number' && stateCode > 0) return stateCode;
    const normalized = stateNameFallback?.trim().toLowerCase();
    if (!normalized) return 0;
    return statesData.find((s) => s.name.trim().toLowerCase() === normalized)?.code ?? 0;
  }, [stateCode, stateNameFallback, statesData]);

  const hasValidStateCode = effectiveStateCode > 0;

  const { data: districtsData = [], isLoading: isDistrictsLoading } = useGetDistrictsByStateQuery(
    effectiveStateCode,
    { skip: !hasValidStateCode }
  );

  const effectiveDistrictCode = useMemo(() => {
    if (typeof districtCode === 'number' && districtCode > 0) return districtCode;
    const normalized = districtNameFallback?.trim().toLowerCase();
    if (!normalized) return 0;
    return districtsData.find((d) => d.name.trim().toLowerCase() === normalized)?.code ?? 0;
  }, [districtCode, districtNameFallback, districtsData]);

  const stateOptions = useMemo<SelectOption[]>(() => {
    const mapped = statesData.map((s) => ({ value: s.code, label: s.name }));
    if (
      hasValidStateCode &&
      stateNameFallback &&
      !mapped.some((o) => Number(o.value) === effectiveStateCode)
    ) {
      return [{ value: effectiveStateCode, label: stateNameFallback }, ...mapped];
    }
    return mapped;
  }, [statesData, hasValidStateCode, effectiveStateCode, stateNameFallback]);

  const districtOptions = useMemo<SelectOption[]>(() => {
    const mapped = districtsData.map((d) => ({ value: d.code, label: d.name }));
    if (
      effectiveDistrictCode > 0 &&
      districtNameFallback &&
      !mapped.some((o) => Number(o.value) === effectiveDistrictCode)
    ) {
      return [{ value: effectiveDistrictCode, label: districtNameFallback }, ...mapped];
    }
    return mapped;
  }, [districtsData, effectiveDistrictCode, districtNameFallback]);

  return {
    statesData,
    districtsData,
    stateOptions,
    districtOptions,
    effectiveStateCode,
    effectiveDistrictCode,
    hasValidStateCode,
    isStatesLoading,
    isDistrictsLoading,
  };
}
