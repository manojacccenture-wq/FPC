import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Modal,
  PageHeader,
  PageLoadingFallback,
} from '../../../../../shared/components';
import { PurchaseOrderDocument } from '../../../../../features/supplier-procurement/components/document/PurchaseOrderDocument';
import { useGetPurchaseOrderDocumentQuery } from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import { displayIsoDate } from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseOrderDocumentPage() {
  const { poId = '' } = useParams<{ poId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [showCreatedModal, setShowCreatedModal] = useState(
    () => searchParams.get('created') === '1'
  );

  const { data: document, isLoading, isError, refetch } = useGetPurchaseOrderDocumentQuery(
    poId,
    { skip: !poId }
  );

  const closeCreatedModal = () => {
    setShowCreatedModal(false);
    if (searchParams.get('created') === '1') {
      navigate(`/fpc/procurement/purchase-orders/${poId}`, { replace: true });
    }
  };

  if (isLoading) return <PageLoadingFallback />;

  if (isError || !document) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">Purchase order document could not be loaded.</Alert>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => navigate('/fpc/procurement/purchase-orders')}
          >
            Back to Purchase Orders
          </Button>
        </div>
      </div>
    );
  }

  const { order } = document;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title={`Purchase Order ${order.poNumber}`}
        description={`${order.supplier.name} · ${order.store.name} · Expected delivery ${displayIsoDate(order.expectedDeliveryDate)}`}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/fpc/procurement/purchase-orders')}
          >
            Back to Purchase Orders
          </Button>
        }
      />

      <PurchaseOrderDocument
        document={document}
        showCreateBanner
        onClose={() => navigate('/fpc/procurement/purchase-orders')}
        closeLabel="Back to Purchase Orders"
      />

      {showCreatedModal && (
        <Modal
          isOpen={showCreatedModal}
          onClose={closeCreatedModal}
          title="Purchase Order Created Successfully"
          showCloseButton
          size="2xl"
          className="sp-document-modal"
          bodyClassName="bg-white"
        >
          <PurchaseOrderDocument
            document={document}
            showCreateBanner
            onClose={closeCreatedModal}
            closeLabel="Close"
          />
        </Modal>
      )}
    </div>
  );
}

export default PurchaseOrderDocumentPage;
