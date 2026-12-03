import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Sprout, ClipboardList, Edit, Trash2, ShieldAlert } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Select,
  Badge,
  Pagination,
  ConfirmationModal,
  Alert,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay, usePageLoading } from '../../../../../shared/loading';
import { resolveErrorMessage } from '../../../../../shared/forms/apiErrors';
import {
  useGetFarmersPagedQuery,
  useDeleteApprovedFarmerMutation,
  useDeleteDraftFarmerMutation,
} from '../../../../../features/farmers/api/farmersApi';
import type { FarmerDto } from '../../../../../shared/api/endpoints/farmers.endpoints';

export const FarmersPage: React.FC = () => {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [villageFilter, setVillageFilter] = useState('');
  const [optionATarget, setOptionATarget] = useState<FarmerDto | null>(null);
  const [optionBTarget, setOptionBTarget] = useState<FarmerDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { pageNumber, pageSize, setPage, changePageSize, resetPagination, restorePageAfterRemoval, paginationParams } =
    usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: pagedFarmers, isLoading, isFetching } = useGetFarmersPagedQuery({
    ...paginationParams,
    search: search.trim() || undefined,
    status: statusFilter === 'All' ? undefined : statusFilter,
    village: villageFilter.trim() || undefined,
  });

  const [deleteApprovedFarmer, { isLoading: isDeletingA }] = useDeleteApprovedFarmerMutation();
  const [deleteDraftFarmer, { isLoading: isDeletingB }] = useDeleteDraftFarmerMutation();

  const handleConfirmOptionA = async (reason?: string) => {
    if (!optionATarget || !reason) return;
    setActionError(null);
    try {
      await withPageLoading(
        async () => {
          const totalCountBeforeRemoval = pagedFarmers?.totalCount ?? 0;
          await deleteApprovedFarmer({ id: optionATarget.id, reason }).unwrap();
          restorePageAfterRemoval(1, totalCountBeforeRemoval);
          setOptionATarget(null);
        },
        { message: 'Removing approved farmer…' }
      );
    } catch (err: unknown) {
      setActionError(resolveErrorMessage(err, 'Unable to soft-delete farmer.'));
    }
  };

  const handleConfirmOptionB = async () => {
    if (!optionBTarget) return;
    setActionError(null);
    try {
      await withPageLoading(
        async () => {
          const totalCountBeforeRemoval = pagedFarmers?.totalCount ?? 0;
          await deleteDraftFarmer(optionBTarget.id).unwrap();
          restorePageAfterRemoval(1, totalCountBeforeRemoval);
          setOptionBTarget(null);
        },
        { message: 'Deleting draft farmer…' }
      );
    } catch (err: unknown) {
      setActionError(resolveErrorMessage(err, 'Unable to delete draft farmer.'));
    }
  };

  return (
    <div className="section-flow text-left space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading farmers…" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="page-eyebrow mb-1">MEMBER REGISTRY</div>
          <h1 className="page-title flex items-center gap-2">
            <Sprout className="w-6 h-6 text-[#0F4C36]" />
            Farmers Directory
          </h1>
          <p className="page-subtitle mt-1">
            Register tenant-isolated farmers, link verified identities, manage drafts & approved amendments.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          leadingIcon={<Plus className="w-4 h-4" />}
          onClick={() => navigate('/fpc/farmers/new')}
        >
          Register Farmer
        </Button>
      </div>

      {actionError && (
        <Alert tone="danger" variant="soft" size="sm">
          {actionError}
        </Alert>
      )}

      <Card className="p-5 space-y-4 border border-neutral-200/80">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            size="sm"
            leadingIcon={<Search className="w-4 h-4" />}
            placeholder="Search by name, member code, village..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPagination();
            }}
          />
          <Select
            size="sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPagination();
            }}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'Draft', label: 'Draft' },
              { value: 'Submitted', label: 'Submitted' },
              { value: 'Approved', label: 'Approved' },
            ]}
          />
          <Input
            size="sm"
            placeholder="Filter by village..."
            value={villageFilter}
            onChange={(e) => {
              setVillageFilter(e.target.value);
              resetPagination();
            }}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs uppercase text-secondary">
                <th className="py-3 px-3">Code</th>
                <th className="py-3 px-3">Farmer Name</th>
                <th className="py-3 px-3">Village</th>
                <th className="py-3 px-3">Masked Aadhaar</th>
                <th className="py-3 px-3">Mobile</th>
                <th className="py-3 px-3 text-right">Acres</th>
                <th className="py-3 px-3 text-right">Shares</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-secondary">
                    Loading farmers...
                  </td>
                </tr>
              ) : (pagedFarmers?.items.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-secondary">
                    No farmer records found for this FPC yet.
                  </td>
                </tr>
              ) : (
                pagedFarmers!.items.map((farmer) => {
                  const isDraft = farmer.status === 'Draft';
                  return (
                    <tr key={farmer.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-3 font-mono text-xs font-semibold">{farmer.memberCode}</td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-primary">{farmer.fullName}</p>
                        {farmer.fatherOrSpouseName && (
                          <p className="text-xs text-secondary">S/o / W/o: {farmer.fatherOrSpouseName}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-secondary">{farmer.village}</td>
                      <td className="py-3 px-3 font-mono text-xs">{farmer.maskedAadhaar}</td>
                      <td className="py-3 px-3 font-mono text-xs">{farmer.maskedMobileNumber}</td>
                      <td className="py-3 px-3 text-right">{farmer.totalLandAcres.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right">{farmer.shareCount}</td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={farmer.status === 'Approved' ? 'success' : isDraft ? 'warning' : 'info'}
                          size="sm"
                        >
                          {farmer.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            leadingIcon={<Edit className="w-3 h-3" />}
                            onClick={() => navigate(`/fpc/farmers/${farmer.id}`)}
                          >
                            {isDraft ? 'Edit Draft' : 'View / Amend'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            title="Baseline & Annual Surveys"
                            onClick={() => navigate(`/fpc/surveys?farmerId=${farmer.id}`)}
                          >
                            <ClipboardList className="w-3.5 h-3.5 text-[#0F4C36]" />
                          </Button>
                          {isDraft ? (
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Option B: Delete Draft"
                              className="text-danger hover:text-danger"
                              onClick={() => setOptionBTarget(farmer)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Option A: Audited Delete Approved"
                              className="text-danger hover:text-danger"
                              onClick={() => setOptionATarget(farmer)}
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {(pagedFarmers?.totalCount ?? 0) > 0 && (
          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={pagedFarmers!.totalCount}
            totalPages={pagedFarmers!.totalPages}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
            isLoading={isFetching}
          />
        )}
      </Card>

      {/* Option A Deletion: Approved / Submitted */}
      <ConfirmationModal
        isOpen={Boolean(optionATarget)}
        onClose={() => setOptionATarget(null)}
        onConfirm={handleConfirmOptionA}
        title="Option A — Soft-Delete Approved Farmer"
        description={`Confirm soft-deletion of ${optionATarget?.fullName ?? 'farmer'} (${optionATarget?.memberCode ?? ''}). Preserves audit trail and any linked shareholder profile.`}
        confirmLabel="Confirm Approved Delete"
        variant="destructive"
        isLoading={isDeletingA}
        remarksLabel="Mandatory Deletion Reason"
        remarksPlaceholder="Minimum 5 characters..."
        remarksRequired
        remarksMinLength={5}
      />

      {/* Option B Deletion: Draft Only */}
      <ConfirmationModal
        isOpen={Boolean(optionBTarget)}
        onClose={() => setOptionBTarget(null)}
        onConfirm={handleConfirmOptionB}
        title="Option B — Delete Farmer Draft"
        description={`Delete draft profile for ${optionBTarget?.fullName ?? 'draft'} (${optionBTarget?.memberCode ?? ''})? Only Draft records may be deleted via Option B.`}
        confirmLabel="Delete Draft"
        variant="destructive"
        isLoading={isDeletingB}
      />
    </div>
  );
};

export default FarmersPage;
