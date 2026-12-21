import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  ConfirmationModal,
  Modal,
  PageHeader,
  PageLoadingFallback,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { emitGlobalNotification } from '../../../../../shared/notifications/NotificationProvider';
import { PurchaseOrderDocument } from '../../../../../features/supplier-procurement/components/document/PurchaseOrderDocument';
import {
  useCancelPurchaseOrderMutation,
  useGetPurchaseOrderDocumentQuery,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import type { GoodsReceiptDto } from '../../../../../features/supplier-procurement/types/supplierProcurement.types';
import {
  displayIsoDate,
  extractApiErrorMessage,
  formatUnitQuantity,
} from '../../../../../features/supplier-procurement/utils/supplierProcurement.utils';

export function PurchaseOrderDocumentPage() {
  const { poId = '' } = useParams<{ poId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const canCreate = useHasPermission('supplier_procurement:create');
  const [showCreatedModal, setShowCreatedModal] = useState(
    () => searchParams.get('created') === '1'
  );
  const [showCancelModal, setShowCancelModal] = useState(false);

  const { data: document, isLoading, isError, refetch } = useGetPurchaseOrderDocumentQuery(
    poId,
    { skip: !poId }
  );
  const [cancelPurchaseOrder, { isLoading: isCancelling }] =
    useCancelPurchaseOrderMutation();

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
  const allowCancel =
    canCreate &&
    (order.status === 'PendingDelivery' || order.status === 'PartiallyReceived');

  const handleConfirmCancel = async (reason?: string) => {
    if (!reason) return;
    try {
      await cancelPurchaseOrder({ id: order.id, body: { reason } }).unwrap();
      setShowCancelModal(false);
      emitGlobalNotification(
        `Purchase Order ${order.poNumber} cancelled and outstanding allocations released.`,
        'success'
      );
    } catch (err) {
      emitGlobalNotification(
        extractApiErrorMessage(err, 'Could not cancel purchase order.'),
        'danger'
      );
    }
  };

  const receiptColumns: TableColumn<GoodsReceiptDto>[] = [
    {
      id: 'challan',
      header: 'CHALLAN NO.',
      cell: (r) => <span className="font-semibold text-brand">{r.deliveryChallanNumber}</span>,
    },
    {
      id: 'receivedAt',
      header: 'RECEIVED ON',
      tone: 'secondary',
      cell: (r) => displayIsoDate(r.receivedAtUtc),
    },
    {
      id: 'inspector',
      header: 'RECEIVING / INSPECTOR',
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium text-primary">{r.receivingOfficer || '—'}</p>
          {r.inspectorName && r.inspectorName !== r.receivingOfficer && (
            <p className="text-secondary">Inspector: {r.inspectorName}</p>
          )}
        </div>
      ),
    },
    {
      id: 'inspectionStatus',
      header: 'INSPECTION',
      cell: (r) => {
        const status = r.inspectionStatus ?? 'Completed';
        return (
          <StatusBadge
            status={status === 'PartiallyAccepted' ? 'partially received' : 'received'}
            label={status === 'PartiallyAccepted' ? 'Partially Accepted' : 'Accepted'}
          />
        );
      },
    },
    {
      id: 'breakdown',
      header: 'LINE INSPECTION DETAILS',
      cell: (r) => (
        <div className="space-y-1 text-xs">
          {r.lines.map((line) => {
            const accepted = line.acceptedQuantity ?? line.receivedQuantity;
            const rejected = line.rejectedQuantity ?? 0;
            const damaged = line.damagedQuantity ?? 0;
            const lineBatches = line.batches ?? [];
            return (
              <div key={line.id} className="sp-receipt-history-line">
                <span className="font-medium text-primary">{line.productName}:</span>{' '}
                <span>
                  Rec {formatUnitQuantity(line.receivedQuantity, line.unit)} · Acc{' '}
                  {formatUnitQuantity(accepted, line.unit)}
                  {rejected > 0
                    ? ` · Rej ${formatUnitQuantity(rejected, line.unit)}${damaged > 0 ? ` (Dmg ${formatUnitQuantity(damaged, line.unit)})` : ''}`
                    : ''}
                </span>
                {lineBatches.length > 0 ? (
                  <div className="sp-receipt-batch-list">
                    {lineBatches.map((b) => (
                      <div key={b.id} className="sp-receipt-batch-chip">
                        <span className="font-medium text-primary">
                          {b.batchNumber ? `Batch ${b.batchNumber}` : 'Non-batch'}
                        </span>
                        {b.manufacturingDate && ` · Mfg ${displayIsoDate(b.manufacturingDate)}`}
                        {b.expiryDate && ` · Exp ${displayIsoDate(b.expiryDate)}`}
                        {b.isExpiredAtReceipt ? ' (Expired - Rejected)' : ''}
                        {` · Rec ${formatUnitQuantity(b.receivedQuantity, line.unit)} / Acc ${formatUnitQuantity(b.acceptedQuantity, line.unit)}`}
                        {b.rejectedQuantity > 0
                          ? ` / Rej ${formatUnitQuantity(b.rejectedQuantity, line.unit)}${b.damagedQuantity > 0 ? ` (Dmg ${formatUnitQuantity(b.damagedQuantity, line.unit)})` : ''}`
                          : ''}
                        {b.rejectionReason ? ` · Reason: ${b.rejectionReason}` : ''}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {line.batchNumber && (
                      <p className="text-[11px] text-secondary">Batch: {line.batchNumber}</p>
                    )}
                    {line.rejectionReason && (
                      <p className="text-[11px] text-danger">Reason: {line.rejectionReason}</p>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {r.inspectionNotes && (
            <p className="text-[11px] text-secondary">Notes: {r.inspectionNotes}</p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title={`Purchase Order ${order.poNumber}`}
        description={`${order.supplier.name} · ${order.store.name} · Expected delivery ${displayIsoDate(order.expectedDeliveryDate)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {allowCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowCancelModal(true)}
              >
                Cancel Purchase Order
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/fpc/procurement/purchase-orders')}
            >
              Back to Purchase Orders
            </Button>
          </div>
        }
      />

      {order.status === 'Cancelled' && (
        <Alert tone="danger" variant="bordered" className="receipt-print-hide">
          <div className="space-y-1">
            <p className="font-semibold">
              This purchase order was cancelled
              {order.cancelledAtUtc ? ` on ${displayIsoDate(order.cancelledAtUtc)}` : ''}.
            </p>
            {order.cancellationReason && (
              <p className="text-xs">Reason: {order.cancellationReason}</p>
            )}
          </div>
        </Alert>
      )}

      <PurchaseOrderDocument
        document={document}
        showCreateBanner
        onClose={() => navigate('/fpc/procurement/purchase-orders')}
        closeLabel="Back to Purchase Orders"
      />

      <Card className="receipt-print-hide sp-receipt-history-card">
        <div className="sp-receipt-history-header">
          <div>
            <h2 className="text-sm font-semibold text-primary">Goods Receipt &amp; Quality Inspection History</h2>
            <p className="text-xs text-secondary">
              Only accepted quantities are posted into FPC warehouse input inventory.
            </p>
          </div>
          <span className="text-xs font-medium text-secondary">
            {order.receipts.length} {order.receipts.length === 1 ? 'Receipt' : 'Receipts'}
          </span>
        </div>

        <Table
          ariaLabel="Goods receipt history"
          data={order.receipts}
          columns={receiptColumns}
          getRowKey={(r) => r.id}
          emptyState={
            <p className="text-xs text-secondary">
              No goods receipts recorded for this purchase order yet.
            </p>
          }
        />
      </Card>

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

      <ConfirmationModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancel}
        variant="destructive"
        isLoading={isCancelling}
        title={`Cancel Purchase Order ${order.poNumber}`}
        description="Cancelling closes all remaining undelivered quantities and releases outstanding supplier batch reservations. Any previously received and accepted warehouse stock remains untouched."
        confirmLabel="Confirm Cancellation"
        remarksLabel="Cancellation Reason"
        remarksPlaceholder="Explain why this purchase order is being cancelled (min 3 characters)..."
        remarksRequired
        remarksMinLength={3}
      />
    </div>
  );
}

export default PurchaseOrderDocumentPage;
