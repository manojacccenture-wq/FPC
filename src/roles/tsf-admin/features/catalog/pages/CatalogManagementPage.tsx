import React, { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Pencil, Layers, Package, Percent } from 'lucide-react';
import { TaxConfigsTab } from '../components/TaxConfigsTab';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  MultiSelect,
  Pagination,
  Select,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { resolveErrorMessage } from '../../../../../shared/forms';
import {
  useCreateActivityMutation,
  useCreateCommodityMutation,
  useGetActivitiesPagedQuery,
  useGetBusinessCatalogQuery,
  useGetCommoditiesPagedQuery,
  useUpdateActivityMutation,
  useUpdateCommodityMutation,
  type CatalogBusinessActivityDto,
  type CatalogCommodityDto,
  type CommodityItemKind,
} from '../../../../../features/onboarding/api/businessCatalogApi';

type ActiveCatalogTab = 'commodities' | 'activities' | 'taxConfigs';

const ITEM_KIND_OPTIONS: { value: CommodityItemKind; label: string }[] = [
  { value: 'PRODUCE', label: 'Raw / Crop Produce' },
  { value: 'PROCESSED_PRODUCT', label: 'Processed / Value-Added' },
  { value: 'LIVESTOCK_PRODUCT', label: 'Livestock / Aquaculture' },
  { value: 'INPUT_SUPPLY', label: 'Agri-Input / Seed / Feed' },
  { value: 'SERVICE_EQUIPMENT', label: 'Machinery / Service' },
];

interface CommodityFormState {
  id: string | null;
  code: string;
  exactName: string;
  displayName: string;
  primarySectorId: string;
  sectorIds: string[];
  businessActivityIds: string[];
  itemKind: CommodityItemKind;
  aliasesText: string;
  displayOrder: string;
  isActive: boolean;
}

interface ActivityFormState {
  id: string | null;
  code: string;
  name: string;
  categoryGroup: string;
  defaultSectorId: string;
  canBePrimary: boolean;
  canBeOther: boolean;
  isServiceActivity: boolean;
  aliasesText: string;
  recommendedCommodityIds: string[];
  displayOrder: string;
  isActive: boolean;
}

const emptyCommodityForm = (): CommodityFormState => ({
  id: null,
  code: '',
  exactName: '',
  displayName: '',
  primarySectorId: '',
  sectorIds: [],
  businessActivityIds: [],
  itemKind: 'PRODUCE',
  aliasesText: '',
  displayOrder: '100',
  isActive: true,
});

const emptyActivityForm = (): ActivityFormState => ({
  id: null,
  code: '',
  name: '',
  categoryGroup: 'Crop & Horticulture',
  defaultSectorId: '',
  canBePrimary: true,
  canBeOther: true,
  isServiceActivity: false,
  aliasesText: '',
  recommendedCommodityIds: [],
  displayOrder: '100',
  isActive: true,
});

const parseAliasList = (raw: string): string[] =>
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const CatalogManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveCatalogTab>('commodities');
  const [taxCreateModalOpen, setTaxCreateModalOpen] = useState(false);

  // Commodity filters & pagination
  const [commoditySearch, setCommoditySearch] = useState('');
  const [commoditySectorFilter, setCommoditySectorFilter] = useState('');
  const [commodityStatusFilter, setCommodityStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const commodityPaging = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  // Activity filters & pagination
  const [activitySearch, setActivitySearch] = useState('');
  const [activityRoleFilter, setActivityRoleFilter] = useState('');
  const [activityStatusFilter, setActivityStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const activityPaging = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  // Modal state
  const [commodityModalOpen, setCommodityModalOpen] = useState(false);
  const [commodityForm, setCommodityForm] = useState<CommodityFormState>(emptyCommodityForm);
  const [commoditySubmitError, setCommoditySubmitError] = useState<string | null>(null);

  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [activityForm, setActivityForm] = useState<ActivityFormState>(emptyActivityForm);
  const [activitySubmitError, setActivitySubmitError] = useState<string | null>(null);

  const { data: catalog } = useGetBusinessCatalogQuery();

  const {
    data: pagedCommodities,
    isLoading: isCommoditiesLoading,
    isFetching: isCommoditiesFetching,
    error: commoditiesError,
  } = useGetCommoditiesPagedQuery({
    ...commodityPaging.paginationParams,
    search: commoditySearch || undefined,
    sectorId: commoditySectorFilter || undefined,
    isActive:
      commodityStatusFilter === 'all' ? undefined : commodityStatusFilter === 'active',
  });

  const {
    data: pagedActivities,
    isLoading: isActivitiesLoading,
    isFetching: isActivitiesFetching,
    error: activitiesError,
  } = useGetActivitiesPagedQuery({
    ...activityPaging.paginationParams,
    search: activitySearch || undefined,
    role: activityRoleFilter || undefined,
    isActive:
      activityStatusFilter === 'all' ? undefined : activityStatusFilter === 'active',
  });

  const [createCommodity, { isLoading: isCreatingCommodity }] = useCreateCommodityMutation();
  const [updateCommodity, { isLoading: isUpdatingCommodity }] = useUpdateCommodityMutation();
  const [createActivity, { isLoading: isCreatingActivity }] = useCreateActivityMutation();
  const [updateActivity, { isLoading: isUpdatingActivity }] = useUpdateActivityMutation();

  const sectorSelectOptions = useMemo(
    () => [
      { value: '', label: 'Select sector...' },
      ...(catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
    ],
    [catalog]
  );

  const sectorMultiOptions = useMemo(
    () => (catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
    [catalog]
  );

  const activityMultiOptions = useMemo(
    () =>
      (catalog?.activities ?? []).map((a) => ({
        value: a.id,
        label: a.name,
        group: a.categoryGroup,
      })),
    [catalog]
  );

  const commodityMultiOptions = useMemo(
    () =>
      (catalog?.commodities ?? []).map((c) => ({
        value: c.id,
        label: c.displayName,
        searchKeywords: [c.exactName, c.code, ...c.legacyAliases],
      })),
    [catalog]
  );

  const openCreateCommodity = () => {
    setCommoditySubmitError(null);
    setCommodityForm(emptyCommodityForm());
    setCommodityModalOpen(true);
  };

  const openEditCommodity = (item: CatalogCommodityDto) => {
    setCommoditySubmitError(null);
    setCommodityForm({
      id: item.id,
      code: item.code,
      exactName: item.exactName,
      displayName: item.displayName,
      primarySectorId: item.primarySectorId ?? '',
      sectorIds: item.sectorIds ?? [],
      businessActivityIds: item.businessActivityIds ?? [],
      itemKind: item.itemKind,
      aliasesText: (item.legacyAliases ?? []).join(', '),
      displayOrder: String(item.displayOrder ?? 0),
      isActive: item.isActive,
    });
    setCommodityModalOpen(true);
  };

  const handleSaveCommodity = async (e: FormEvent) => {
    e.preventDefault();
    setCommoditySubmitError(null);

    const payload = {
      code: commodityForm.code.trim(),
      exactName: commodityForm.exactName.trim(),
      displayName: commodityForm.displayName.trim(),
      primarySectorId: commodityForm.primarySectorId || null,
      sectorIds: commodityForm.sectorIds,
      businessActivityIds: commodityForm.businessActivityIds,
      itemKind: commodityForm.itemKind,
      legacyAliases: parseAliasList(commodityForm.aliasesText),
      displayOrder: Number(commodityForm.displayOrder) || 0,
      isActive: commodityForm.isActive,
    };

    try {
      if (commodityForm.id) {
        await updateCommodity({ id: commodityForm.id, body: payload }).unwrap();
      } else {
        await createCommodity(payload).unwrap();
      }
      setCommodityModalOpen(false);
    } catch (err) {
      setCommoditySubmitError(
        resolveErrorMessage(err, 'Failed to save master commodity entry.')
      );
    }
  };

  const openCreateActivity = () => {
    setActivitySubmitError(null);
    setActivityForm(emptyActivityForm());
    setActivityModalOpen(true);
  };

  const openEditActivity = (item: CatalogBusinessActivityDto) => {
    setActivitySubmitError(null);
    setActivityForm({
      id: item.id,
      code: item.code,
      name: item.name,
      categoryGroup: item.categoryGroup,
      defaultSectorId: item.defaultSectorId ?? '',
      canBePrimary: item.canBePrimary,
      canBeOther: item.canBeOther,
      isServiceActivity: item.isServiceActivity,
      aliasesText: (item.legacyAliases ?? []).join(', '),
      recommendedCommodityIds: item.recommendedCommodityIds ?? [],
      displayOrder: String(item.displayOrder ?? 0),
      isActive: item.isActive,
    });
    setActivityModalOpen(true);
  };

  const handleSaveActivity = async (e: FormEvent) => {
    e.preventDefault();
    setActivitySubmitError(null);

    const payload = {
      code: activityForm.code.trim(),
      name: activityForm.name.trim(),
      categoryGroup: activityForm.categoryGroup.trim() || 'General',
      defaultSectorId: activityForm.defaultSectorId || null,
      canBePrimary: activityForm.canBePrimary,
      canBeOther: activityForm.canBeOther,
      isServiceActivity: activityForm.isServiceActivity,
      legacyAliases: parseAliasList(activityForm.aliasesText),
      recommendedCommodityIds: activityForm.recommendedCommodityIds,
      displayOrder: Number(activityForm.displayOrder) || 0,
      isActive: activityForm.isActive,
    };

    try {
      if (activityForm.id) {
        await updateActivity({ id: activityForm.id, body: payload }).unwrap();
      } else {
        await createActivity(payload).unwrap();
      }
      setActivityModalOpen(false);
    } catch (err) {
      setActivitySubmitError(
        resolveErrorMessage(err, 'Failed to save master business activity.')
      );
    }
  };

  return (
    <div className="section-flow text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="page-eyebrow mb-1">MASTER CATALOG GOVERNANCE</div>
          <h1 className="page-title">Business Activities &amp; Commodities</h1>
          <p className="page-subtitle mt-1">
            Centrally manage approved business activities, commodity display names, aliases, and relationships.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          data-tour="cat-add-btn"
          onClick={() => {
            if (activeTab === 'commodities') openCreateCommodity();
            else if (activeTab === 'activities') openCreateActivity();
            else setTaxCreateModalOpen(true);
          }}
          className="rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-5 h-9 text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          {activeTab === 'commodities'
            ? 'Add Commodity'
            : activeTab === 'activities'
              ? 'Add Business Activity'
              : 'Add GST Rate'}
        </Button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'commodities' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'commodities'}
          data-tour="cat-tab-commodities"
          onClick={() => setActiveTab('commodities')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Package className="w-3.5 h-3.5" />
          Commodities ({pagedCommodities?.totalCount ?? catalog?.commodities.length ?? 0})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'activities' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'activities'}
          data-tour="cat-tab-activities"
          onClick={() => setActiveTab('activities')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Layers className="w-3.5 h-3.5" />
          Business Activities ({pagedActivities?.totalCount ?? catalog?.activities.length ?? 0})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'taxConfigs' ? 'primary' : 'outline'}
          aria-selected={activeTab === 'taxConfigs'}
          data-tour="cat-tab-tax"
          onClick={() => setActiveTab('taxConfigs')}
          className="rounded-full text-xs h-8 px-4 flex items-center gap-1.5"
        >
          <Percent className="w-3.5 h-3.5" />
          GST / Tax Rates
        </Button>
      </div>

      {activeTab === 'taxConfigs' ? (
        <TaxConfigsTab
          commodities={catalog?.commodities ?? []}
          isCreateModalOpen={taxCreateModalOpen}
          onCloseCreateModal={() => setTaxCreateModalOpen(false)}
        />
      ) : activeTab === 'commodities' ? (
        <Card className="card-padding space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="w-full md:max-w-xs" data-tour="cat-search">
              <Input
                size="sm"
                placeholder="Search by exact name, display name, code or alias"
                value={commoditySearch}
                onChange={(e) => {
                  setCommoditySearch(e.target.value);
                  commodityPaging.resetPagination();
                }}
                leadingIcon={<Search className="w-4 h-4 text-secondary" />}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-48">
                <Select
                  size="sm"
                  value={commoditySectorFilter}
                  onChange={(e) => {
                    setCommoditySectorFilter(e.target.value);
                    commodityPaging.resetPagination();
                  }}
                  options={[
                    { value: '', label: 'All Sectors' },
                    ...(catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
                  ]}
                />
              </div>

              {(['all', 'active', 'inactive'] as const).map((st) => (
                <Button
                  key={st}
                  size="xs"
                  variant={commodityStatusFilter === st ? 'secondary' : 'outline'}
                  onClick={() => {
                    setCommodityStatusFilter(st);
                    commodityPaging.resetPagination();
                  }}
                  className="text-xs h-8 px-3 rounded-full capitalize"
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          {commoditiesError && (
            <div className="catalog-status-banner catalog-status-banner--error">
              {resolveErrorMessage(commoditiesError, 'Unable to load commodities catalog.')}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-secondary">
                  <th className="py-2.5 px-3 font-semibold">Display Name</th>
                  <th className="py-2.5 px-3 font-semibold">Exact Name</th>
                  <th className="py-2.5 px-3 font-semibold">Code</th>
                  <th className="py-2.5 px-3 font-semibold">Primary Sector</th>
                  <th className="py-2.5 px-3 font-semibold">Kind</th>
                  <th className="py-2.5 px-3 font-semibold">Aliases</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isCommoditiesLoading ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-secondary">
                      Loading master commodities...
                    </td>
                  </tr>
                ) : (pagedCommodities?.items?.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-secondary">
                      No matching commodities found.
                    </td>
                  </tr>
                ) : (
                  pagedCommodities!.items.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50/70">
                      <td className="py-2.5 px-3 font-semibold text-primary">{item.displayName}</td>
                      <td className="py-2.5 px-3 text-secondary">{item.exactName}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-secondary">{item.code}</td>
                      <td className="py-2.5 px-3 text-secondary">{item.primarySectorName || '—'}</td>
                      <td className="py-2.5 px-3 text-secondary">{item.itemKind}</td>
                      <td className="py-2.5 px-3 text-secondary max-w-[180px] truncate">
                        {item.legacyAliases.length > 0 ? item.legacyAliases.join(', ') : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant={item.isActive ? 'success' : 'neutral'}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => openEditCommodity(item)}
                          className="text-brand hover:bg-brand-soft"
                        >
                          <Pencil className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            pageNumber={commodityPaging.pageNumber}
            pageSize={commodityPaging.pageSize}
            totalCount={pagedCommodities?.totalCount ?? 0}
            totalPages={pagedCommodities?.totalPages ?? 1}
            onPageChange={commodityPaging.setPage}
            onPageSizeChange={commodityPaging.changePageSize}
            isLoading={isCommoditiesFetching}
          />
        </Card>
      ) : (
        <Card className="card-padding space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="w-full md:max-w-xs" data-tour="cat-search">
              <Input
                size="sm"
                placeholder="Search by activity name, code or group"
                value={activitySearch}
                onChange={(e) => {
                  setActivitySearch(e.target.value);
                  activityPaging.resetPagination();
                }}
                leadingIcon={<Search className="w-4 h-4 text-secondary" />}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['', 'PRIMARY', 'OTHER'] as const).map((role) => (
                <Button
                  key={role || 'ALL'}
                  size="xs"
                  variant={activityRoleFilter === role ? 'secondary' : 'outline'}
                  onClick={() => {
                    setActivityRoleFilter(role);
                    activityPaging.resetPagination();
                  }}
                  className="text-xs h-8 px-3 rounded-full"
                >
                  {role === '' ? 'All Roles' : role === 'PRIMARY' ? 'Primary' : 'Other'}
                </Button>
              ))}

              {(['all', 'active', 'inactive'] as const).map((st) => (
                <Button
                  key={st}
                  size="xs"
                  variant={activityStatusFilter === st ? 'secondary' : 'outline'}
                  onClick={() => {
                    setActivityStatusFilter(st);
                    activityPaging.resetPagination();
                  }}
                  className="text-xs h-8 px-3 rounded-full capitalize"
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          {activitiesError && (
            <div className="catalog-status-banner catalog-status-banner--error">
              {resolveErrorMessage(activitiesError, 'Unable to load business activities catalog.')}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-secondary">
                  <th className="py-2.5 px-3 font-semibold">Activity Name</th>
                  <th className="py-2.5 px-3 font-semibold">Code</th>
                  <th className="py-2.5 px-3 font-semibold">Group</th>
                  <th className="py-2.5 px-3 font-semibold">Default Sector</th>
                  <th className="py-2.5 px-3 font-semibold">Allowed Roles</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isActivitiesLoading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-secondary">
                      Loading master business activities...
                    </td>
                  </tr>
                ) : (pagedActivities?.items?.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-secondary">
                      No matching business activities found.
                    </td>
                  </tr>
                ) : (
                  pagedActivities!.items.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50/70">
                      <td className="py-2.5 px-3 font-semibold text-primary">{item.name}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-secondary">{item.code}</td>
                      <td className="py-2.5 px-3 text-secondary">{item.categoryGroup}</td>
                      <td className="py-2.5 px-3 text-secondary">{item.defaultSectorName || '—'}</td>
                      <td className="py-2.5 px-3 space-x-1">
                        {item.canBePrimary && <Badge variant="brand">Primary</Badge>}
                        {item.canBeOther && <Badge variant="neutral">Other</Badge>}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant={item.isActive ? 'success' : 'neutral'}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => openEditActivity(item)}
                          className="text-brand hover:bg-brand-soft"
                        >
                          <Pencil className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            pageNumber={activityPaging.pageNumber}
            pageSize={activityPaging.pageSize}
            totalCount={pagedActivities?.totalCount ?? 0}
            totalPages={pagedActivities?.totalPages ?? 1}
            onPageChange={activityPaging.setPage}
            onPageSizeChange={activityPaging.changePageSize}
            isLoading={isActivitiesFetching}
          />
        </Card>
      )}

      {/* Commodity Create / Edit Modal */}
      <Modal
        isOpen={commodityModalOpen}
        onClose={() => setCommodityModalOpen(false)}
        title={commodityForm.id ? 'Edit Master Commodity' : 'Add Master Commodity'}
        size="lg"
      >
        <form onSubmit={handleSaveCommodity} className="space-y-4">
          {commoditySubmitError && (
            <div className="catalog-status-banner catalog-status-banner--error">{commoditySubmitError}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Stable Code *"
              required
              disabled={Boolean(commodityForm.id)}
              placeholder="BLACK_RICE"
              value={commodityForm.code}
              onChange={(e) => setCommodityForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              helperText={commodityForm.id ? 'Immutable after creation.' : 'Uppercase identifier, independent of display name.'}
            />
            <Select
              label="Item Kind *"
              value={commodityForm.itemKind}
              onChange={(e) => setCommodityForm((p) => ({ ...p, itemKind: e.target.value as CommodityItemKind }))}
              options={ITEM_KIND_OPTIONS}
            />
            <Input
              label="Exact Name *"
              required
              placeholder="Black Rice"
              value={commodityForm.exactName}
              onChange={(e) => setCommodityForm((p) => ({ ...p, exactName: e.target.value }))}
            />
            <Input
              label="Display Name *"
              required
              placeholder="Black Rice (Chak-Hao)"
              value={commodityForm.displayName}
              onChange={(e) => setCommodityForm((p) => ({ ...p, displayName: e.target.value }))}
            />
            <Select
              label="Primary Sector"
              value={commodityForm.primarySectorId}
              onChange={(e) => setCommodityForm((p) => ({ ...p, primarySectorId: e.target.value }))}
              options={sectorSelectOptions}
            />
            <Input
              label="Display Order"
              type="number"
              value={commodityForm.displayOrder}
              onChange={(e) => setCommodityForm((p) => ({ ...p, displayOrder: e.target.value }))}
            />
            <div className="md:col-span-2">
              <MultiSelect
                label="All Mapped Sectors"
                options={sectorMultiOptions}
                value={commodityForm.sectorIds}
                onChange={(vals) => setCommodityForm((p) => ({ ...p, sectorIds: vals }))}
                placeholder="Select sectors..."
              />
            </div>
            <div className="md:col-span-2">
              <MultiSelect
                label="Linked Business Activities"
                options={activityMultiOptions}
                value={commodityForm.businessActivityIds}
                onChange={(vals) => setCommodityForm((p) => ({ ...p, businessActivityIds: vals }))}
                placeholder="Select activities that handle this commodity..."
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="Legacy Aliases (comma-separated)"
                placeholder="chak hao, kala chawal"
                value={commodityForm.aliasesText}
                onChange={(e) => setCommodityForm((p) => ({ ...p, aliasesText: e.target.value }))}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={commodityForm.isActive}
              onChange={(e) => setCommodityForm((p) => ({ ...p, isActive: e.target.checked }))}
            />
            Active (selectable by FPCs)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCommodityModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isCreatingCommodity || isUpdatingCommodity}
            >
              Save Commodity
            </Button>
          </div>
        </form>
      </Modal>

      {/* Business Activity Create / Edit Modal */}
      <Modal
        isOpen={activityModalOpen}
        onClose={() => setActivityModalOpen(false)}
        title={activityForm.id ? 'Edit Business Activity' : 'Add Business Activity'}
        size="lg"
      >
        <form onSubmit={handleSaveActivity} className="space-y-4">
          {activitySubmitError && (
            <div className="catalog-status-banner catalog-status-banner--error">{activitySubmitError}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Stable Code *"
              required
              disabled={Boolean(activityForm.id)}
              placeholder="COLD_CHAIN"
              value={activityForm.code}
              onChange={(e) => setActivityForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            />
            <Input
              label="Category Group *"
              required
              placeholder="Inputs, Processing & Services"
              value={activityForm.categoryGroup}
              onChange={(e) => setActivityForm((p) => ({ ...p, categoryGroup: e.target.value }))}
            />
            <div className="md:col-span-2">
              <Input
                label="Activity Name *"
                required
                placeholder="Cold Chain & Reefer Logistics"
                value={activityForm.name}
                onChange={(e) => setActivityForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <Select
              label="Default Sector"
              value={activityForm.defaultSectorId}
              onChange={(e) => setActivityForm((p) => ({ ...p, defaultSectorId: e.target.value }))}
              options={sectorSelectOptions}
            />
            <Input
              label="Display Order"
              type="number"
              value={activityForm.displayOrder}
              onChange={(e) => setActivityForm((p) => ({ ...p, displayOrder: e.target.value }))}
            />
            <div className="md:col-span-2">
              <MultiSelect
                label="Recommended Commodities"
                options={commodityMultiOptions}
                value={activityForm.recommendedCommodityIds}
                onChange={(vals) => setActivityForm((p) => ({ ...p, recommendedCommodityIds: vals }))}
                placeholder="Select recommended commodities..."
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="Legacy Aliases (comma-separated)"
                placeholder="cold storage, refrigeration"
                value={activityForm.aliasesText}
                onChange={(e) => setActivityForm((p) => ({ ...p, aliasesText: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-primary">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activityForm.canBePrimary}
                onChange={(e) => setActivityForm((p) => ({ ...p, canBePrimary: e.target.checked }))}
              />
              Can be Primary Activity
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activityForm.canBeOther}
                onChange={(e) => setActivityForm((p) => ({ ...p, canBeOther: e.target.checked }))}
              />
              Can be Other Activity
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activityForm.isServiceActivity}
                onChange={(e) => setActivityForm((p) => ({ ...p, isServiceActivity: e.target.checked }))}
              />
              Service / Processing Activity
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activityForm.isActive}
                onChange={(e) => setActivityForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              Active
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setActivityModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isCreatingActivity || isUpdatingActivity}
            >
              Save Activity
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CatalogManagementPage;
