import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card } from '../../../../../shared/components';
import { useGetSupplierByIdQuery } from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerProfileLayout } from '../../../../../features/business-partners/components/PartnerProfileLayout';
import { formatSupplierCategoryLabel } from '../../../../../features/business-partners/constants/partnerOptions';

interface SupplierProfilePageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const SupplierProfilePage: React.FC<SupplierProfilePageProps> = ({
  readOnly = false,
  basePath = '/fpc/suppliers',
}) => {
  const navigate = useNavigate();
  const { supplierId } = useParams<{ supplierId: string }>();
  const { data: supplier, isLoading, isError } = useGetSupplierByIdQuery(supplierId!, {
    skip: !supplierId,
  });

  if (isLoading) {
    return <div className="p-8 text-sm text-slate-500">Loading supplier profile...</div>;
  }

  if (isError || !supplier) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate(basePath)}>
          Back to all records
        </Button>
        <Alert tone="danger" title="Supplier not found">
          The requested supplier could not be found or you do not have access to it.
        </Alert>
      </div>
    );
  }

  const categoryLabel = formatSupplierCategoryLabel(supplier.supplierCategory);

  return (
    <PartnerProfileLayout
      partner={supplier.partner}
      roleCode={supplier.supplierCode}
      roleLabel="Category"
      roleTypeOrCategoryLabel={categoryLabel}
      roleStatus={supplier.status}
      editButtonLabel="Edit supplier"
      readOnly={readOnly}
      onBack={() => navigate(basePath)}
      onEdit={() => navigate(`${basePath}/${supplier.id}/edit`)}
      commercialTermsCard={
        <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Procurement &amp; payment terms
            </h2>
            <p className="text-xs text-slate-500">
              Supplier category and commercial settlement terms
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Category</p>
              <p className="font-semibold text-slate-900 mt-0.5">{categoryLabel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Payment terms</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {supplier.paymentTermsDays} days
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Business status</p>
              <p className="font-semibold text-slate-900 mt-0.5">{supplier.status}</p>
            </div>
          </div>
        </Card>
      }
    />
  );
};

export default SupplierProfilePage;
