import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Modal, PageLoadingFallback } from '../../../shared/components';
import { useGetSalesOrderDocumentQuery } from '../api/salesApi';
import { SalesOrderDocument } from '../components/document/SalesOrderDocument';

export function SalesOrderDocumentPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const { data: doc, isLoading, isError } = useGetSalesOrderDocumentQuery(orderId, {
    skip: !orderId,
  });

  const handleClose = () => {
    navigate('/fpc/sales/orders/new');
  };

  if (isLoading) return <PageLoadingFallback />;
  if (isError || !doc) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">Purchase Order document could not be loaded.</Alert>
        <Button variant="secondary" onClick={handleClose}>
          Back to Enter produce sale
        </Button>
      </div>
    );
  }

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title="Purchase Order Created Successfully"
      size="xl"
    >
      <SalesOrderDocument document={doc} onClose={handleClose} />
    </Modal>
  );
}

export default SalesOrderDocumentPage;
