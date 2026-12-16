import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, PageHeader, PageLoadingFallback } from '../../../shared/components';
import { useGetSalesOrderDocumentQuery } from '../api/salesApi';
import { SalesOrderDocument } from '../components/document/SalesOrderDocument';

export function SalesOrderDocumentPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const { data: doc, isLoading, isError } = useGetSalesOrderDocumentQuery(orderId, {
    skip: !orderId,
  });

  const handleBack = () => {
    navigate('/fpc/sales/orders/new');
  };

  if (isLoading) return <PageLoadingFallback />;
  if (isError || !doc) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">Purchase Order document could not be loaded.</Alert>
        <Button variant="secondary" onClick={handleBack}>
          Back to Enter produce sale
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agri Business"
        title="Purchase Order"
        description={`Purchase Order ${doc.order.orderNumber} for ${doc.order.buyerNameSnapshot}.`}
      />
      <SalesOrderDocument
        document={doc}
        onClose={handleBack}
        closeLabel="Back to Enter produce sale"
      />
    </div>
  );
}

export default SalesOrderDocumentPage;
