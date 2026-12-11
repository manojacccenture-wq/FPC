import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card } from '../../../../../shared/components';
import { useGetBuyerByIdQuery } from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerProfileLayout } from '../../../../../features/business-partners/components/PartnerProfileLayout';
import { formatInrCurrency } from '../../../../../features/business-partners/constants/partnerOptions';

interface BuyerProfilePageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const BuyerProfilePage: React.FC<BuyerProfilePageProps> = ({
  readOnly = false,
  basePath = '/fpc/buyers',
}) => {
  const navigate = useNavigate();
  const { buyerId } = useParams<{ buyerId: string }>();
  const { data: buyer, isLoading, isError } = useGetBuyerByIdQuery(buyerId!, { skip: !buyerId });

  if (isLoading) {
    return <div className="p-8 text-sm text-slate-500">Loading buyer profile...</div>;
  }

  if (isError || !buyer) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate(basePath)}>
          Back to all records
        </Button>
        <Alert tone="danger" title="Buyer not found">
          The requested buyer could not be found or you do not have access to it.
        </Alert>
      </div>
    );
  }

  return (
    <PartnerProfileLayout
      partner={buyer.partner}
      roleCode={buyer.buyerCode}
      roleLabel="Buyer type"
      roleTypeOrCategoryLabel={buyer.buyerType}
      roleStatus={buyer.status}
      editButtonLabel="Edit buyer"
      readOnly={readOnly}
      onBack={() => navigate(basePath)}
      onEdit={() => navigate(`${basePath}/${buyer.id}/edit`)}
      commercialTermsCard={
        <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Credit &amp; commercial terms
            </h2>
            <p className="text-xs text-slate-500">
              Credit settings and settlement governance
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Credit limit</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {formatInrCurrency(buyer.creditLimit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Payment terms</p>
              <p className="font-semibold text-slate-900 mt-0.5">{buyer.paymentTermsDays} days</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Business status</p>
              <p className="font-semibold text-slate-900 mt-0.5">{buyer.status}</p>
            </div>
          </div>
        </Card>
      }
    />
  );
};

export default BuyerProfilePage;
