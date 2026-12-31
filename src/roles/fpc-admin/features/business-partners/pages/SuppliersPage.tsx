import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, ConfirmationModal, type TableColumn } from '../../../../../shared/components';
import {
  useDeleteSupplierMutation,
  useGetSuppliersQuery,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerListingTable } from '../../../../../features/business-partners/components/PartnerListingTable';
import {
  SUPPLIER_CATEGORY_OPTIONS,
  formatSupplierCategoryLabel,
} from '../../../../../features/business-partners/constants/partnerOptions';
import { usePartnerFilters } from '../../../../../features/business-partners/hooks/usePartnerFilters';
import type {
  SupplierCategory,
  SupplierListItemDto,
} from '../../../../../features/business-partners/types/businessPartner.types';

interface SuppliersPageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const SuppliersPage: React.FC<SuppliersPageProps> = ({
  readOnly = false,
  basePath = '/fpc/suppliers',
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

  const [supplierToDelete, setSupplierToDelete] = useState<SupplierListItemDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data: pageData, isLoading } = useGetSuppliersQuery({
    search: debouncedSearch || undefined,
    supplierCategory: (filters.categoryOrType as SupplierCategory | '') || undefined,
    pageNumber: filters.pageNumber,
    pageSize: filters.pageSize,
  });

  const [deleteSupplier, { isLoading: isDeleting }] = useDeleteSupplierMutation();

  const suppliers = pageData?.items ?? [];
  const totalCount = pageData?.totalCount ?? 0;
  const totalPages = pageData?.totalPages ?? 1;

  const handleExportCsv = () => {
    const headers = [
      'Supplier Code',
      'Partner Code',
      'Supplier Name',
      'Category',
      'GSTIN',
      'Contact Person',
      'Location',
      'Payment Terms (Days)',
      'Bank',
      'Status',
    ];
    const rows = suppliers.map((s) => [
      s.supplierCode,
      s.partnerCode,
      s.businessName,
      formatSupplierCategoryLabel(s.supplierCategory),
      s.gstin,
      s.contactPerson,
      `${s.district}, ${s.state}`,
      String(s.paymentTermsDays),
      s.maskedBankAccount,
      s.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'fpc-suppliers.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    if (!supplierToDelete) return;
    setDeleteError(null);
    try {
      await deleteSupplier(supplierToDelete.id).unwrap();
      setSupplierToDelete(null);
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setSupplierToDelete(null);
      setDeleteError(
        apiErr?.data?.detail || apiErr?.data?.message || 'Unable to delete supplier.'
      );
    }
  };

  const columns: TableColumn<SupplierListItemDto>[] = [
    {
      id: 'supplier',
      header: 'Supplier',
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
            {row.district} • {row.supplierCode}
          </p>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: (row) => formatSupplierCategoryLabel(row.supplierCategory),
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
                onClick={() => setSupplierToDelete(row)}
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
        <Alert tone="danger" title="Could not delete supplier">
          {deleteError}
        </Alert>
      )}

      <PartnerListingTable
        title="Supplier master"
        subtitle="Create, edit, export and review supplier records. Deletion is soft and preserves shared business partner history."
        searchLabel="Search supplier"
        searchPlaceholder="Search supplier / GSTIN / contact"
        filterLabel="Category filter"
        filterAllLabel="All categories"
        filterOptions={SUPPLIER_CATEGORY_OPTIONS}
        addButtonLabel="Add supplier"
        footerSubjectPlural="suppliers"
        filters={filters}
        onSearchChange={setSearch}
        onCategoryOrTypeChange={setCategoryOrType}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        items={suppliers}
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
        isOpen={Boolean(supplierToDelete)}
        onClose={() => setSupplierToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Supplier"
        description={
          supplierToDelete
            ? `Are you sure you want to remove "${supplierToDelete.businessName}" (${supplierToDelete.supplierCode}) from Suppliers? The underlying Business Partner record will remain intact if it also holds a Buyer role.`
            : ''
        }
        confirmLabel="Delete Supplier"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default SuppliersPage;
