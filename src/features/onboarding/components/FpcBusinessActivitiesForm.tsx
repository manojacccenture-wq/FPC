import { forwardRef, useImperativeHandle, useMemo, type FormEvent } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { AlertCircle, ChevronRight, RefreshCw, Search, Star } from 'lucide-react';
import { Card } from '../../../shared/components/Card';
import { Input } from '../../../shared/components/Input';
import { DatePicker } from '../../../shared/components/DatePicker';
import { MultiSelect, type MultiSelectOption } from '../../../shared/components/MultiSelect';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError, resolveErrorMessage } from '../../../shared/forms';
import {
  useGetBusinessCatalogQuery,
  type CatalogBusinessActivityDto,
  type CatalogCommodityDto,
} from '../api/businessCatalogApi';
import {
  businessActivitiesSchema,
  type BusinessActivitiesFormValues,
} from '../schemas/businessActivities.schema';
import type {
  FpcBusinessActivitiesFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import { businessActivitiesGuidance } from '../constants/fieldGuidance';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';

export interface FpcBusinessActivitiesFormProps {
  initialData?: Partial<FpcBusinessActivitiesFormData> | null;
  onSubmit: (values: BusinessActivitiesFormValues) => Promise<void> | void;
  onPreviousStep: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

const MISSING_COMMODITY_MESSAGE =
  'Commodity not found in catalog. Missing commodities cannot be added here — please contact TSF Admin to add it to the master catalog.';

const normalizeIdArray = (val?: string[] | null): string[] =>
  Array.isArray(val) ? val.map((v) => v.trim()).filter(Boolean) : [];

export const FpcBusinessActivitiesForm = forwardRef<
  StepFormHandle<BusinessActivitiesFormValues>,
  FpcBusinessActivitiesFormProps
>(({
  initialData,
  onSubmit,
  onPreviousStep,
  isReadOnly = false,
  onNextStep,
  stepErrors,
  validationTarget,
  isSaving = false,
}, ref) => {
  const {
    data: catalog,
    isLoading: isCatalogLoading,
    isFetching: isCatalogFetching,
    error: catalogError,
    refetch: refetchCatalog,
  } = useGetBusinessCatalogQuery();

  const formValues: BusinessActivitiesFormValues = {
    sectorIds: normalizeIdArray(initialData?.sectorIds),
    primaryActivityIds: normalizeIdArray(initialData?.primaryActivityIds),
    otherActivityIds: normalizeIdArray(initialData?.otherActivityIds),
    commodityIds: normalizeIdArray(initialData?.commodityIds),
    focusedCommodityIds: normalizeIdArray(initialData?.focusedCommodityIds),
    sectors: initialData?.sectors ?? [],
    primaryActivity: Array.isArray(initialData?.primaryActivity) ? initialData.primaryActivity : [],
    otherActivities: initialData?.otherActivities ?? [],
    commoditiesHandled: Array.isArray(initialData?.commoditiesHandled) ? initialData.commoditiesHandled : [],
    focusedCommodities: initialData?.focusedCommodities ?? [],
    commencementDate: initialData?.commencementDate || '',
    targetFarmers: initialData?.targetFarmers || '',
    villagesCovered: initialData?.villagesCovered || '',
    activityScope: initialData?.activityScope || '',
  };

  const {
    control,
    register,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useFpcForm<BusinessActivitiesFormValues>({
    schema: businessActivitiesSchema,
    defaultValues: formValues,
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });

  useStepValidationTarget(7, setError, stepErrors, validationTarget);

  useImperativeHandle(
    ref,
    () => ({
      getDraftValues: () => getValues(),
    }),
    [getValues]
  );

  const selectedSectorIds = useWatch({ control, name: 'sectorIds' }) ?? [];
  const selectedPrimaryActivityIds = useWatch({ control, name: 'primaryActivityIds' }) ?? [];
  const selectedOtherActivityIds = useWatch({ control, name: 'otherActivityIds' }) ?? [];
  const selectedCommodityIds = useWatch({ control, name: 'commodityIds' }) ?? [];

  const catalogMaps = useMemo(() => {
    const sectorById = new Map((catalog?.sectors ?? []).map((s) => [s.id, s]));
    const activityById = new Map<string, CatalogBusinessActivityDto>(
      (catalog?.activities ?? []).map((a) => [a.id, a])
    );
    const commodityById = new Map<string, CatalogCommodityDto>(
      (catalog?.commodities ?? []).map((c) => [c.id, c])
    );
    return { sectorById, activityById, commodityById };
  }, [catalog]);

  // 1. Sectors options
  const sectorOptions = useMemo<MultiSelectOption[]>(() => {
    return (catalog?.sectors ?? []).map((s) => ({
      value: s.id,
      label: s.name,
      group: s.isCoreSector ? 'Core Agricultural Sectors' : 'Allied & Service Domains',
      searchKeywords: [s.code, s.description ?? ''].filter(Boolean),
    }));
  }, [catalog]);

  // 2. Primary Business Activity options (prioritizing selected sectors if any)
  const primaryActivityOptions = useMemo<MultiSelectOption[]>(() => {
    const sectorSet = new Set(selectedSectorIds);
    const activities = (catalog?.activities ?? []).filter((a) => a.canBePrimary);

    const sorted = [...activities].sort((a, b) => {
      if (sectorSet.size > 0) {
        const aMatch = a.defaultSectorId && sectorSet.has(a.defaultSectorId) ? 0 : 1;
        const bMatch = b.defaultSectorId && sectorSet.has(b.defaultSectorId) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      return a.displayOrder - b.displayOrder || a.name.localeCompare(b.name);
    });

    return sorted.map((a) => ({
      value: a.id,
      label: a.name,
      group: a.categoryGroup,
      badge: a.defaultSectorId && sectorSet.has(a.defaultSectorId) ? 'Sector match' : undefined,
      searchKeywords: [a.code, a.categoryGroup, ...a.legacyAliases],
    }));
  }, [catalog, selectedSectorIds]);

  // 3. Other / Secondary Business Activity options (excludes chosen Primary activities)
  const otherActivityOptions = useMemo<MultiSelectOption[]>(() => {
    const primarySet = new Set(selectedPrimaryActivityIds);
    return (catalog?.activities ?? [])
      .filter((a) => a.canBeOther && !primarySet.has(a.id))
      .map((a) => ({
        value: a.id,
        label: a.name,
        group: a.categoryGroup,
        searchKeywords: [a.code, a.categoryGroup, ...a.legacyAliases],
      }));
  }, [catalog, selectedPrimaryActivityIds]);

  // 4. Eligible commodity IDs & options split by Primary vs Other Business Activities
  const { primaryEligibleIds, otherEligibleIds, primaryCommodityOptions, otherCommodityOptions } = useMemo(() => {
    const empty = {
      primaryEligibleIds: new Set<string>(),
      otherEligibleIds: new Set<string>(),
      primaryCommodityOptions: [] as MultiSelectOption[],
      otherCommodityOptions: [] as MultiSelectOption[],
    };
    const allCommodities = catalog?.commodities ?? [];
    if (allCommodities.length === 0) return empty;

    const pEligible = new Set<string>();
    const pReason = new Map<string, string>();
    for (const actId of selectedPrimaryActivityIds) {
      const act = catalogMaps.activityById.get(actId);
      if (!act) continue;
      for (const cId of act.recommendedCommodityIds) {
        pEligible.add(cId);
        if (!pReason.has(cId)) pReason.set(cId, act.name);
      }
    }

    const oEligible = new Set<string>();
    const oReason = new Map<string, string>();
    for (const actId of selectedOtherActivityIds) {
      const act = catalogMaps.activityById.get(actId);
      if (!act) continue;
      for (const cId of act.otherCommodityIds) {
        oEligible.add(cId);
        if (!oReason.has(cId)) oReason.set(cId, act.name);
      }
    }

    const sortByOrder = (a: CatalogCommodityDto, b: CatalogCommodityDto) =>
      a.displayOrder - b.displayOrder || a.displayName.localeCompare(b.displayName);

    const toOption = (c: CatalogCommodityDto, reasonMap: Map<string, string>): MultiSelectOption => ({
      value: c.id,
      label: c.displayName,
      group: c.primarySectorName || 'Master Catalog',
      badge: reasonMap.get(c.id),
      searchKeywords: [c.exactName, c.displayName, c.code, c.normalizedName, ...c.legacyAliases],
    });

    return {
      primaryEligibleIds: pEligible,
      otherEligibleIds: oEligible,
      primaryCommodityOptions: allCommodities.filter((c) => pEligible.has(c.id)).sort(sortByOrder).map((c) => toOption(c, pReason)),
      otherCommodityOptions: allCommodities.filter((c) => oEligible.has(c.id)).sort(sortByOrder).map((c) => toOption(c, oReason)),
    };
  }, [catalog, catalogMaps, selectedPrimaryActivityIds, selectedOtherActivityIds]);

  const primaryCommodityValue = useMemo(
    () => selectedCommodityIds.filter((id) => primaryEligibleIds.has(id)),
    [selectedCommodityIds, primaryEligibleIds]
  );

  const otherCommodityValue = useMemo(
    () => selectedCommodityIds.filter((id) => otherEligibleIds.has(id)),
    [selectedCommodityIds, otherEligibleIds]
  );

  // 5. Focused Produce options (strictly restricted to already-selected commodityIds)
  const focusedCommodityOptions = useMemo<MultiSelectOption[]>(() => {
    const selectedSet = new Set(selectedCommodityIds);
    return (catalog?.commodities ?? [])
      .filter((c) => selectedSet.has(c.id))
      .map((c) => ({
        value: c.id,
        label: c.displayName,
        badge: c.primarySectorName ?? undefined,
        searchKeywords: [c.exactName, c.code, ...c.legacyAliases],
      }));
  }, [catalog, selectedCommodityIds]);

  const syncDerivedDisplayMirrors = (overrides?: Partial<BusinessActivitiesFormValues>) => {
    const current = { ...getValues(), ...overrides };
    setValue(
      'sectors',
      (current.sectorIds ?? [])
        .map((id) => catalogMaps.sectorById.get(id)?.name)
        .filter((n): n is string => Boolean(n)),
      { shouldDirty: false }
    );
    setValue(
      'primaryActivity',
      (current.primaryActivityIds ?? [])
        .map((id) => catalogMaps.activityById.get(id)?.name)
        .filter((n): n is string => Boolean(n)),
      { shouldDirty: false }
    );
    setValue(
      'otherActivities',
      (current.otherActivityIds ?? [])
        .map((id) => catalogMaps.activityById.get(id)?.name)
        .filter((n): n is string => Boolean(n)),
      { shouldDirty: false }
    );
    setValue(
      'commoditiesHandled',
      (current.commodityIds ?? [])
        .map((id) => catalogMaps.commodityById.get(id)?.displayName)
        .filter((n): n is string => Boolean(n)),
      { shouldDirty: false }
    );
    setValue(
      'focusedCommodities',
      (current.focusedCommodityIds ?? [])
        .map((id) => catalogMaps.commodityById.get(id)?.displayName)
        .filter((n): n is string => Boolean(n)),
      { shouldDirty: false }
    );
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      syncDerivedDisplayMirrors();
      await onSubmit(getValues());
    } catch (err: unknown) {
      applyServerErrors(err, setError);
    }
  };

  const catalogUnavailable = Boolean(catalogError) && !catalog;
  const catalogEmpty = !isCatalogLoading && !catalogError && (catalog?.commodities?.length ?? 0) === 0;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormServerError errors={errors} />

      {/* Main Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
      >
        {/* Header with Step 07 Badge */}
        <div className="flex items-center gap-3.5 mb-2">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
            07
          </div>
          <div>
            <h3 className="text-primary">
              Business activities
            </h3>
            <p className="text-secondary mt-0.5">
              Select your FPC sectors, business activities, and approved master catalog commodities.
            </p>
          </div>
        </div>

        {/* Catalog loading / error / empty states */}
        {isCatalogLoading && (
          <div className="catalog-status-banner catalog-status-banner--info" role="status">
            <span>Loading approved master business activity &amp; commodity catalog…</span>
          </div>
        )}

        {catalogError && (
          <div className="catalog-status-banner catalog-status-banner--error" role="alert">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {resolveErrorMessage(
                  catalogError,
                  'Could not load the master business catalog. Please retry.'
                )}
              </span>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => refetchCatalog()}
              disabled={isCatalogFetching}
              className="shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Retry
            </Button>
          </div>
        )}

        {catalogEmpty && (
          <div className="catalog-status-banner catalog-status-banner--info">
            <span>No active master catalog items are currently available. Please contact TSF Admin.</span>
          </div>
        )}

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          {/* Row 1: Agricultural Sectors (optional) */}
          <div className="col-span-1 md:col-span-2">
            <Controller
              name="sectorIds"
              control={control}
              render={({ field }) => (
                <MultiSelect
                  id="fpc-sectors"
                  guidance={businessActivitiesGuidance.sectorIds}
                  label="Agricultural sectors"
                  disabled={isReadOnly || isCatalogLoading || catalogUnavailable}
                  trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                  placeholder={isCatalogLoading ? 'Loading sectors...' : 'Select agricultural sectors (optional)...'}
                  options={sectorOptions}
                  value={field.value ?? []}
                  onChange={(vals) => {
                    field.onChange(vals);
                    syncDerivedDisplayMirrors({ sectorIds: vals });
                  }}
                  onBlur={field.onBlur}
                  error={errors.sectorIds?.message}
                />
              )}
            />
          </div>

          {/* Row 2: Primary business activity & Other / Secondary business activity */}
          <Controller
            name="primaryActivityIds"
            control={control}
            render={({ field }) => (
              <MultiSelect
                id="fpc-primary-activity"
                guidance={businessActivitiesGuidance.primaryActivityIds}
                label="Primary business activity *"
                required
                disabled={isReadOnly || isCatalogLoading || catalogUnavailable}
                trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                placeholder={isCatalogLoading ? 'Loading activities...' : 'Select primary business activities...'}
                options={primaryActivityOptions}
                value={field.value ?? []}
                onChange={(vals) => {
                  field.onChange(vals);
                  // Keep Primary and Other disjoint without useEffect
                  const primarySet = new Set(vals);
                  const currentOther = getValues('otherActivityIds') ?? [];
                  const prunedOther = currentOther.filter((id) => !primarySet.has(id));
                  if (prunedOther.length !== currentOther.length) {
                    setValue('otherActivityIds', prunedOther, { shouldValidate: true, shouldDirty: true });
                  }

                  // Prune commodities only if catalog is loaded (protects saved drafts during hydration)
                  let nextCommodities = getValues('commodityIds') ?? [];
                  let nextFocused = getValues('focusedCommodityIds') ?? [];
                  if (catalog) {
                    const eligibleSet = new Set<string>();
                    for (const actId of vals) {
                      catalogMaps.activityById.get(actId)?.recommendedCommodityIds.forEach((id) => eligibleSet.add(id));
                    }
                    for (const actId of prunedOther) {
                      catalogMaps.activityById.get(actId)?.otherCommodityIds.forEach((id) => eligibleSet.add(id));
                    }
                    const filteredCommodities = nextCommodities.filter((id) => eligibleSet.has(id));
                    if (filteredCommodities.length !== nextCommodities.length) {
                      nextCommodities = filteredCommodities;
                      setValue('commodityIds', nextCommodities, { shouldValidate: true, shouldDirty: true });
                      const commSet = new Set(nextCommodities);
                      const filteredFocused = nextFocused.filter((id) => commSet.has(id));
                      if (filteredFocused.length !== nextFocused.length) {
                        nextFocused = filteredFocused;
                        setValue('focusedCommodityIds', nextFocused, { shouldValidate: true, shouldDirty: true });
                      }
                    }
                  }
                  syncDerivedDisplayMirrors({
                    primaryActivityIds: vals,
                    otherActivityIds: prunedOther,
                    commodityIds: nextCommodities,
                    focusedCommodityIds: nextFocused,
                  });
                }}
                onBlur={field.onBlur}
                error={errors.primaryActivityIds?.message}
              />
            )}
          />

          <Controller
            name="otherActivityIds"
            control={control}
            render={({ field }) => (
              <MultiSelect
                id="fpc-other-activity"
                guidance={businessActivitiesGuidance.otherActivityIds}
                label="Other / supporting business activities"
                disabled={isReadOnly || isCatalogLoading || catalogUnavailable}
                trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                placeholder={isCatalogLoading ? 'Loading activities...' : 'Select supporting activities (optional)...'}
                options={otherActivityOptions}
                value={field.value ?? []}
                onChange={(vals) => {
                  field.onChange(vals);
                  let nextCommodities = getValues('commodityIds') ?? [];
                  let nextFocused = getValues('focusedCommodityIds') ?? [];
                  if (catalog) {
                    const eligibleSet = new Set<string>();
                    for (const actId of getValues('primaryActivityIds') ?? []) {
                      catalogMaps.activityById.get(actId)?.recommendedCommodityIds.forEach((id) => eligibleSet.add(id));
                    }
                    for (const actId of vals) {
                      catalogMaps.activityById.get(actId)?.otherCommodityIds.forEach((id) => eligibleSet.add(id));
                    }
                    const filteredCommodities = nextCommodities.filter((id) => eligibleSet.has(id));
                    if (filteredCommodities.length !== nextCommodities.length) {
                      nextCommodities = filteredCommodities;
                      setValue('commodityIds', nextCommodities, { shouldValidate: true, shouldDirty: true });
                      const commSet = new Set(nextCommodities);
                      const filteredFocused = nextFocused.filter((id) => commSet.has(id));
                      if (filteredFocused.length !== nextFocused.length) {
                        nextFocused = filteredFocused;
                        setValue('focusedCommodityIds', nextFocused, { shouldValidate: true, shouldDirty: true });
                      }
                    }
                  }
                  syncDerivedDisplayMirrors({
                    otherActivityIds: vals,
                    commodityIds: nextCommodities,
                    focusedCommodityIds: nextFocused,
                  });
                }}
                onBlur={field.onBlur}
                error={errors.otherActivityIds?.message}
              />
            )}
          />

          {/* Row 3: Primary & Other Commodities handled (strict master catalog, filtered by selected activities) */}
          <Controller
            name="commodityIds"
            control={control}
            render={({ field }) => {
              const handleCombinedChange = (combined: string[]) => {
                field.onChange(combined);
                const commoditySet = new Set(combined);
                const currentFocused = getValues('focusedCommodityIds') ?? [];
                const prunedFocused = currentFocused.filter((id) => commoditySet.has(id));
                if (prunedFocused.length !== currentFocused.length) {
                  setValue('focusedCommodityIds', prunedFocused, { shouldValidate: true, shouldDirty: true });
                }
                syncDerivedDisplayMirrors({ commodityIds: combined, focusedCommodityIds: prunedFocused });
              };

              return (
                <>
                  <MultiSelect
                    id="fpc-primary-commodities-handled"
                    guidance={businessActivitiesGuidance.commodityIds}
                    label="Primary commodities handled *"
                    required
                    disabled={isReadOnly || isCatalogLoading || catalogUnavailable || selectedPrimaryActivityIds.length === 0}
                    leadingIcon={<Search className="w-4 h-4 text-secondary" />}
                    trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                    placeholder={
                      isCatalogLoading
                        ? 'Loading catalog commodities...'
                        : selectedPrimaryActivityIds.length === 0
                          ? 'Select a primary business activity first...'
                          : 'Search primary commodities...'
                    }
                    emptyMessage={
                      selectedPrimaryActivityIds.length === 0
                        ? 'Select at least one Primary Business Activity to view mapped commodities.'
                        : MISSING_COMMODITY_MESSAGE
                    }
                    options={primaryCommodityOptions}
                    value={primaryCommodityValue}
                    onChange={(vals) => {
                      const combined = Array.from(new Set([...vals, ...otherCommodityValue]));
                      handleCombinedChange(combined);
                    }}
                    onBlur={field.onBlur}
                    error={errors.commodityIds?.message}
                  />

                  <MultiSelect
                    id="fpc-other-commodities-handled"
                    guidance={businessActivitiesGuidance.commodityIds}
                    label="Other / supporting commodities handled"
                    disabled={isReadOnly || isCatalogLoading || catalogUnavailable || selectedOtherActivityIds.length === 0}
                    leadingIcon={<Search className="w-4 h-4 text-secondary" />}
                    trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                    placeholder={
                      isCatalogLoading
                        ? 'Loading catalog commodities...'
                        : selectedOtherActivityIds.length === 0
                          ? 'Select an other/supporting activity first...'
                          : 'Search supporting commodities (optional)...'
                    }
                    emptyMessage={
                      selectedOtherActivityIds.length === 0
                        ? 'Select at least one Other Business Activity to view mapped commodities.'
                        : MISSING_COMMODITY_MESSAGE
                    }
                    options={otherCommodityOptions}
                    value={otherCommodityValue}
                    onChange={(vals) => {
                      const combined = Array.from(new Set([...primaryCommodityValue, ...vals]));
                      handleCombinedChange(combined);
                    }}
                    onBlur={field.onBlur}
                  />
                </>
              );
            }}
          />

          <Controller
            name="focusedCommodityIds"
            control={control}
            render={({ field }) => (
              <MultiSelect
                id="fpc-focused-commodities"
                guidance={businessActivitiesGuidance.focusedCommodityIds}
                label="Focused produce (headline focus)"
                disabled={isReadOnly || isCatalogLoading || selectedCommodityIds.length === 0}
                leadingIcon={<Star className="w-4 h-4 text-secondary" />}
                trailingIcon={<ChevronRight className="w-4 h-4 text-neutral-400 stroke-[2]" />}
                placeholder={
                  selectedCommodityIds.length === 0
                    ? 'Select commodities handled first...'
                    : 'Highlight focus commodities (optional)...'
                }
                helperText="Only commodities already selected above can be marked as focused produce."
                options={focusedCommodityOptions}
                value={field.value ?? []}
                onChange={(vals) => {
                  field.onChange(vals);
                  syncDerivedDisplayMirrors({ focusedCommodityIds: vals });
                }}
                onBlur={field.onBlur}
                error={errors.focusedCommodityIds?.message}
              />
            )}
          />

          {/* Row 4: Date of commencement & Target farmers enrolment */}
          <Controller
            name="commencementDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                id="fpc-commencement-date"
                guidance={businessActivitiesGuidance.commencementDate}
                label="Date of commencement *"
                required
                disabled={isReadOnly}
                placeholder="dd-mm-yyyy"
                error={errors.commencementDate?.message}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />

          <Input
            id="fpc-target-farmers"
            guidance={businessActivitiesGuidance.targetFarmers}
            label="Target farmers enrolment *"
            required
            disabled={isReadOnly}
            placeholder="250"
            error={errors.targetFarmers?.message}
            {...register('targetFarmers')}
          />

          {/* Row 5: Villages covered */}
          <Input
            id="fpc-villages-covered"
            guidance={businessActivitiesGuidance.villagesCovered}
            label="Villages covered *"
            required
            disabled={isReadOnly}
            placeholder="15"
            error={errors.villagesCovered?.message}
            {...register('villagesCovered')}
          />

          <div className="hidden md:block" aria-hidden="true" />

          {/* Row 6: Activity scope & operational description (full-width) */}
          <div className="col-span-1 md:col-span-2">
            <Input
              id="fpc-activity-scope"
              guidance={businessActivitiesGuidance.activityScope}
              label="Activity scope & operational description *"
              required
              disabled={isReadOnly}
              placeholder="Procurement, aggregation and marketing of commodities across target villages."
              error={errors.activityScope?.message}
              {...register('activityScope')}
            />
          </div>
        </div>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onPreviousStep}
          className="rounded-full bg-brand-soft text-brand hover:bg-forest-100 px-6 py-2.5 text-xs font-semibold"
        >
          ← Previous Step
        </Button>
        {isReadOnly ? (
          onNextStep && (
            <Button
              type="button"
              variant="primary"
              onClick={onNextStep}
              className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              Next: Final Review →
            </Button>
          )
        ) : (
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting || isSaving}
            loadingText="Saving activities..."
            className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            Save and Continue →
          </Button>
        )}
      </div>
    </form>
  );
});

FpcBusinessActivitiesForm.displayName = 'FpcBusinessActivitiesForm';
