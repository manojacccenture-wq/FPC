import React from 'react';
import { Search, ClipboardList, Edit, Trash2, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Card,
  Input,
  Pagination,
  RowActionsMenu,
  Select,
  Table,
  type RowActionItem,
  type TableColumn,
} from '../../../../shared/components';
import type { FarmerDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import { FARMER_STATUS_FILTER_OPTIONS } from '../../constants/farmerOptions';
import type { FarmerFilters } from '../../types/farmerDirectory.types';
import { canOpenFarmerProfile } from '../../utils/farmerProfileAccess';

export interface FarmersTableCardProps {
  filters: FarmerFilters;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onVillageFilterChange: (value: string) => void;
  items: readonly FarmerDto[];
  isLoading: boolean;
  isFetching: boolean;
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onEditOrView: (id: string) => void;
  onRowClick?: (id: string) => void;
  onOpenSurveys: (farmerId: string) => void;
  onDeleteDraft: (farmer: FarmerDto) => void;
  onDeleteApproved: (farmer: FarmerDto) => void;
}

export const FarmersTableCard: React.FC<FarmersTableCardProps> = ({
  filters,
  onSearchChange,
  onStatusFilterChange,
  onVillageFilterChange,
  items,
  isLoading,
  isFetching,
  pageNumber,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onEditOrView,
  onRowClick,
  onOpenSurveys,
  onDeleteDraft,
  onDeleteApproved,
}) => {
  const columns: TableColumn<FarmerDto>[] = [
    {
      id: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold',
      cell: (farmer) => farmer.memberCode,
    },
    {
      id: 'fullName',
      header: 'Farmer Name',
      cell: (farmer) => (
        <>
          <p className="font-medium text-primary">{farmer.fullName}</p>
          {farmer.fatherOrSpouseName && (
            <p className="text-xs text-secondary">S/o / W/o: {farmer.fatherOrSpouseName}</p>
          )}
        </>
      ),
    },
    {
      id: 'village',
      header: 'Village',
      tone: 'secondary',
      cell: (farmer) => farmer.village,
    },
    {
      id: 'aadhaar',
      header: 'Masked Aadhaar',
      cellClassName: 'font-mono text-xs',
      cell: (farmer) => farmer.maskedAadhaar,
    },
    {
      id: 'mobile',
      header: 'Mobile',
      cellClassName: 'font-mono text-xs',
      cell: (farmer) => farmer.maskedMobileNumber,
    },
    {
      id: 'acres',
      header: 'Acres',
      align: 'right',
      cell: (farmer) => farmer.totalLandAcres.toFixed(2),
    },
    {
      id: 'shares',
      header: 'Shares',
      align: 'right',
      cell: (farmer) => farmer.shareCount,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (farmer) => {
        const isDraft = farmer.status === 'Draft';
        return (
          <Badge
            variant={farmer.status === 'Approved' ? 'success' : isDraft ? 'warning' : 'info'}
            size="sm"
          >
            {farmer.status}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'center',
      stopRowClickPropagation: true,
      cell: (farmer) => {
        const isDraft = farmer.status === 'Draft';
        const rowActions: RowActionItem[] = [
          {
            id: 'edit-view',
            label: isDraft ? 'Edit Draft' : 'View / Amend',
            icon: <Edit className="w-3.5 h-3.5" />,
            onClick: () => onEditOrView(farmer.id),
          },
          {
            id: 'surveys',
            label: 'Baseline & Annual Surveys',
            icon: <ClipboardList className="w-3.5 h-3.5 text-[#0F4C36]" />,
            onClick: () => onOpenSurveys(farmer.id),
          },
          isDraft
            ? {
                id: 'delete-draft',
                label: 'Delete Draft',
                icon: <Trash2 className="w-3.5 h-3.5" />,
                tone: 'danger',
                onClick: () => onDeleteDraft(farmer),
              }
            : {
                id: 'delete-approved',
                label: 'Delete',
                icon: <ShieldAlert className="w-3.5 h-3.5" />,
                tone: 'danger',
                onClick: () => onDeleteApproved(farmer),
              },
        ];

        return (
          <RowActionsMenu
            items={rowActions}
            ariaLabel={`Actions for ${farmer.fullName}`}
          />
        );
      },
    },
  ];

  return (
    <Card className="p-5 space-y-4 border border-neutral-200/80">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input
          size="sm"
          leadingIcon={<Search className="w-4 h-4" />}
          placeholder="Search by name, member code, village..."
          value={filters.search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <Select
          size="sm"
          value={filters.statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          options={FARMER_STATUS_FILTER_OPTIONS}
        />
        <Input
          size="sm"
          placeholder="Filter by village..."
          value={filters.villageFilter}
          onChange={(e) => onVillageFilterChange(e.target.value)}
        />
      </div>

      <Table<FarmerDto>
        data={items}
        columns={columns}
        getRowKey={(farmer) => farmer.id}
        isLoading={isLoading}
        isRowClickable={onRowClick ? canOpenFarmerProfile : undefined}
        onRowClick={
          onRowClick
            ? (farmer) => {
                if (canOpenFarmerProfile(farmer)) {
                  onRowClick(farmer.id);
                }
              }
            : undefined
        }
        loadingState="Loading farmers..."
        emptyState="No farmer records found for this FPC yet."
        footer={
          totalCount > 0 ? (
            <Pagination
              pageNumber={pageNumber}
              pageSize={pageSize}
              totalCount={totalCount}
              totalPages={totalPages}
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
              isLoading={isFetching}
            />
          ) : undefined
        }
      />
    </Card>
  );
};

export default FarmersTableCard;
