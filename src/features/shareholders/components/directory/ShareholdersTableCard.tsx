import React from 'react';
import {
  Search,
  CheckCircle2,
  Eye,
  Edit,
  Trash2,
  ShieldAlert,
  Receipt,
  Award,
} from 'lucide-react';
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
import type { ShareholderSummaryDto } from '../../api/shareholdersApi';
import {
  SHAREHOLDER_ALLOTMENT_STATUS_OPTIONS,
  SHAREHOLDER_PAYMENT_STATUS_OPTIONS,
} from '../../constants/shareholderOptions';
import type { ShareholderFilters } from '../../types/shareholderDirectory.types';

export interface ShareholdersTableCardProps {
  filters: ShareholderFilters;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onPaymentStatusFilterChange: (value: string) => void;
  items: readonly ShareholderSummaryDto[];
  isLoading: boolean;
  isFetching: boolean;
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  isTsfAdmin: boolean;
  isFpcAdmin: boolean;
  onViewShareholder: (id: string) => void;
  onViewReceipt: (id: string) => void;
  onViewCertificate?: (id: string) => void;
  onVerifyShareholder: (sh: ShareholderSummaryDto) => void;
  onDeleteApproved: (sh: ShareholderSummaryDto) => void;
  onDeleteDraft: (sh: ShareholderSummaryDto) => void;
}

export const ShareholdersTableCard: React.FC<ShareholdersTableCardProps> = ({
  filters,
  onSearchChange,
  onStatusFilterChange,
  onPaymentStatusFilterChange,
  items,
  isLoading,
  isFetching,
  pageNumber,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
  isTsfAdmin,
  isFpcAdmin,
  onViewShareholder,
  onViewReceipt,
  onViewCertificate,
  onVerifyShareholder,
  onDeleteApproved,
  onDeleteDraft,
}) => {
  const columns: TableColumn<ShareholderSummaryDto>[] = [
    {
      id: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold',
      cell: (sh) => sh.shareholderCode ?? '—',
    },
    {
      id: 'shareholder',
      header: 'Shareholder',
      cell: (sh) => (
        <>
          <p className="font-medium text-primary">{sh.fullName}</p>
          <p className="text-xs text-secondary">{sh.village ?? ''}</p>
        </>
      ),
    },
    {
      id: 'aadhaar',
      header: 'Masked Aadhaar',
      cellClassName: 'font-mono text-xs',
      cell: (sh) => sh.maskedAadhaar,
    },
    {
      id: 'shares',
      header: 'Shares',
      align: 'right',
      cell: (sh) => sh.totalShares,
    },
    {
      id: 'capital',
      header: 'Capital (INR)',
      align: 'right',
      cell: (sh) => `₹${sh.totalShareCapital.toFixed(2)}`,
    },
    {
      id: 'payment',
      header: 'Payment',
      cell: (sh) => (
        <Badge
          variant={
            sh.latestPaymentVerificationStatus === 'Verified'
              ? 'success'
              : sh.latestPaymentVerificationStatus === 'Rejected'
                ? 'danger'
                : 'warning'
          }
          size="sm"
        >
          {sh.latestPaymentMode} · {sh.latestPaymentVerificationStatus}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (sh) => (
        <Badge
          variant={sh.isActive ? 'success' : sh.status === 'Draft' ? 'neutral' : 'info'}
          size="sm"
        >
          {sh.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'center',
      cell: (sh) => {
        const isPendingVerify =
          sh.latestPaymentVerificationStatus === 'PendingVerification' &&
          sh.status === 'Submitted' &&
          Boolean(sh.latestSubscriptionId);

        const rowActions: RowActionItem[] = [
          {
            id: 'view',
            label: isTsfAdmin ? 'Inspect' : sh.status === 'Draft' ? 'Resume' : 'View',
            icon: isTsfAdmin ? <Eye className="w-3.5 h-3.5" /> : <Edit className="w-3.5 h-3.5" />,
            onClick: () => onViewShareholder(sh.id),
          },
          ...(sh.status !== 'Draft'
            ? [
                {
                  id: 'receipt',
                  label: 'Receipt',
                  icon: <Receipt className="w-3.5 h-3.5" />,
                  onClick: () => onViewReceipt(sh.id),
                },
              ]
            : []),
          ...(sh.status === 'Approved' && onViewCertificate
            ? [
                {
                  id: 'certificate',
                  label: 'Share Certificate',
                  icon: <Award className="w-3.5 h-3.5 text-[#8E2420]" />,
                  onClick: () => onViewCertificate(sh.id),
                },
              ]
            : []),
          ...(isFpcAdmin && isPendingVerify
            ? [
                {
                  id: 'verify',
                  label: `Verify ${sh.latestPaymentMode}`,
                  icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#0F4C36]" />,
                  onClick: () => onVerifyShareholder(sh),
                },
              ]
            : []),
          ...(isFpcAdmin
            ? [
                sh.status === 'Draft'
                  ? {
                      id: 'delete-draft',
                      label: 'Delete Draft',
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      tone: 'danger' as const,
                      onClick: () => onDeleteDraft(sh),
                    }
                  : {
                      id: 'delete-approved',
                      label: 'Soft-Delete Shareholder',
                      icon: <ShieldAlert className="w-3.5 h-3.5" />,
                      tone: 'danger' as const,
                      onClick: () => onDeleteApproved(sh),
                    },
              ]
            : []),
        ];

        return (
          <RowActionsMenu
            items={rowActions}
            ariaLabel={`Actions for ${sh.fullName}`}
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
          placeholder="Search shareholder name, code, village..."
          value={filters.search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <Select
          size="sm"
          value={filters.statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          options={SHAREHOLDER_ALLOTMENT_STATUS_OPTIONS}
        />
        <Select
          size="sm"
          value={filters.paymentStatusFilter}
          onChange={(e) => onPaymentStatusFilterChange(e.target.value)}
          options={SHAREHOLDER_PAYMENT_STATUS_OPTIONS}
        />
      </div>

      <Table<ShareholderSummaryDto>
        data={items}
        columns={columns}
        getRowKey={(sh) => sh.id}
        isLoading={isLoading}
        loadingState="Loading shareholders..."
        emptyState="No shareholder records found."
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

export default ShareholdersTableCard;
