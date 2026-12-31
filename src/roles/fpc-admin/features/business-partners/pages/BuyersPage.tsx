import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, ConfirmationModal, type TableColumn } from '../../../../../shared/components';
import {
  useDeleteBuyerMutation,
  useGetBuyersQuery,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerListingTable } from '../../../../../features/business-partners/components/PartnerListingTable';
import {
  BUYER_TYPE_OPTIONS,
  formatInrCurrency,
} from '../../../../../features/business-partners/constants/partnerOptions';
import { usePartnerFilters } from '../../../../../features/business-partners/hooks/usePartnerFilters';
import type {
  BuyerListItemDto,
  BuyerType,
} from '../../../../../features/business-partners/types/businessPartner.types';

interface BuyersPageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const BuyersPage: React.FC<BuyersPageProps> = ({
  readOnly = false,
  basePath = '/fpc/buyers',
}) => {
  const navigate = useNavigate();
  const {
    filters,
    debouncedSearch,
    setSearch,
    setCategoryOrType,
    setPage,
    setPageSize,
  } = usePartnerFilters();

  const [buyerToDelete, setBuyerToDelete] = useState<BuyerListItemDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data: pageData, isLoading } = useGetBuyersQuery({
    search: debouncedSearch || undefined,
    buyerType: (filters.categoryOrType as BuyerType | '') || undefined,
    pageNumber: filters.pageNumber,
    pageSize: filters.pageSize,
  });

  const [deleteBuyer, { isLoading: isDeleting }] = useDeleteBuyerMutation();

  const buyers = pageData?.items ?? [];
  const totalCount = pageData?.totalCount ?? 0;
  const totalPages = pageData?.totalPages ?? 1;

  const handleExportCsv = () => {
    const headers = [
      'Buyer Code',
      'Partner Code',
      'Buyer Name',
      'Type',
      'GSTIN',
      'Contact Person',
      'Location',
      'Payment Terms (Days)',
      'Credit Limit (INR)',
      'Bank',
      'Status',
    ];
    const rows = buyers.map((b) => [
      b.buyerCode,
      b.partnerCode,
      b.businessName,
      b.buyerType,
      b.gstin,
      b.contactPerson,
      `${b.district}, ${b.state}`,
      String(b.paymentTermsDays),
      String(b.creditLimit),
      b.maskedBankAccount,
      b.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'fpc-buyers.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    if (!buyerToDelete) return;
    setDeleteError(null);
    try {
      await deleteBuyer(buyerToDelete.id).unwrap();
      setBuyerToDelete(null);
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setBuyerToDelete(null);
      setDeleteError(apiErr?.data?.detail || apiErr?.data?.message || 'Unable to delete buyer.');
    }
  };

  const columns: TableColumn<BuyerListItemDto>[] = [
    {
      id: 'buyer',
      header: 'Buyer',
      tone: 'strong',
      cell: (row) => (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => navigate(`${basePath}/${row.id}`)}
            className="h-auto min-h-0 p-0 font-semibold text-slate-900 hover:bg-transparent hover:text-emerald-700 text-left"
          >
            {row.businessName}
          </Button>
          <p className="text-xs text-slate-500">
            {row.district} • {row.buyerCode}
          </p>
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      cell: (row) => row.buyerType,
    },
    {
      id: 'gstin',
      header: 'GSTIN',
      cell: (row) => <span className="font-mono text-xs">{row.gstin}</span>,
    },
    {
      id: 'contact',
      header: 'Contact',
      cell: (row) => (
        <div>
          <p className="text-slate-900">{row.contactPerson}</p>
          <p className="text-xs text-slate-500">{row.maskedMobileNumber}</p>
        </div>
      ),
    },
    {
      id: 'paymentTerms',
      header: 'Payment terms',
      cell: (row) => `${row.paymentTermsDays} days`,
    },
    {
      id: 'creditLimit',
      header: 'Credit limit',
      align: 'right',
      cell: (row) => formatInrCurrency(row.creditLimit),
    },
    {
      id: 'bank',
      header: 'Bank',
      cell: (row) => <span className="font-mono text-xs">{row.maskedBankAccount}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge variant={row.status === 'Active' ? 'success' : 'neutral'} size="sm" pill>
          {row.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-3 text-xs font-medium">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => navigate(`${basePath}/${row.id}`)}
            className="h-auto min-h-0 p-0 text-slate-600 hover:bg-transparent hover:text-slate-900"
          >
            Profile
          </Button>
          {!readOnly && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => navigate(`${basePath}/${row.id}/edit`)}
                className="h-auto min-h-0 p-0 text-slate-600 hover:bg-transparent hover:text-emerald-700"
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setBuyerToDelete(row)}
                className="h-auto min-h-0 p-0 text-rose-600 hover:bg-transparent hover:text-rose-700"
              >
                Delete
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {deleteError && (
        <Alert tone="danger" title="Could not delete buyer">
          {deleteError}
        </Alert>
      )}

      <PartnerListingTable
        title="Buyer master"
        subtitle="Create, edit, export and review buyer records. Deletion is soft and preserves shared business partner history."
        searchLabel="Search buyer"
        searchPlaceholder="Search buyer / GSTIN / contact"
        filterLabel="Type filter"
        filterAllLabel="All types"
        filterOptions={BUYER_TYPE_OPTIONS}
        addButtonLabel="Add buyer"
        footerSubjectPlural="buyers"
        filters={filters}
        onSearchChange={setSearch}
        onCategoryOrTypeChange={setCategoryOrType}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        items={buyers}
        totalCount={totalCount}
        totalPages={totalPages}
        columns={columns}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        readOnly={readOnly}
        onAdd={() => navigate(`${basePath}/new`)}
        onExportCsv={handleExportCsv}
      />

      <ConfirmationModal
        isOpen={Boolean(buyerToDelete)}
        onClose={() => setBuyerToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Buyer"
        description={
          buyerToDelete
            ? `Are you sure you want to remove "${buyerToDelete.businessName}" (${buyerToDelete.buyerCode}) from Buyers? The underlying Business Partner record will remain intact if it also holds a Supplier role.`
            : ''
        }
        confirmLabel="Delete Buyer"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default BuyersPage;
