import React, { useMemo } from 'react';
import { ArrowLeft, PackageCheck } from 'lucide-react';
import { Alert, Badge, Button, Card } from '../../../../shared/components';
import { TransactionReceipt } from '../../../../shared/components/receipt';
import { mapPurchaseOrderDocumentToReceipt } from '../../../supplier-procurement/utils/purchaseOrderReceiptModel';
import { DEMO_LETTERHEAD } from '../demoData';
import type { DemoPurchaseOrder } from '../demo.types';
import { toPurchaseOrderDocumentView } from '../demoService';

export interface DemoPurchaseOrderDocumentProps {
  order: DemoPurchaseOrder;
  onBackToOrders: () => void;
  onOpenReceive?: () => void;
  onFinishToSummary: () => void;
  canReceive?: boolean;
}

export const DemoPurchaseOrderDocument: React.FC<DemoPurchaseOrderDocumentProps> = ({
  order,
  onBackToOrders,
  onOpenReceive,
  onFinishToSummary,
  canReceive = true,
}) => {
  const docDto = useMemo(() => toPurchaseOrderDocumentView(order), [order]);
  const receiptModel = useMemo(
    () => mapPurchaseOrderDocumentToReceipt(docDto, DEMO_LETTERHEAD),
    [docDto]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="warning">SAMPLE</Badge>
          <Badge variant="danger">DEMO ONLY</Badge>
          <Badge variant="neutral">NOT POSTED</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leadingIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={onBackToOrders}
          >
            Sample Purchase Orders
          </Button>
          {canReceive && onOpenReceive && order.status !== 'Received' && order.status !== 'Cancelled' && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              leadingIcon={<PackageCheck className="h-3.5 w-3.5" />}
              onClick={onOpenReceive}
            >
              Simulate Receive Goods
            </Button>
          )}
          <Button type="button" variant="secondary" size="sm" onClick={onFinishToSummary}>
            View Demo Summary
          </Button>
        </div>
      </div>

      <Alert tone="warning" variant="bordered">
        <strong>SAMPLE · DEMO ONLY · NOT POSTED:</strong> This document uses fictional letterhead
        and sample figures. Nothing has been saved to PostgreSQL or inventory stock.
      </Alert>

      <div className="relative rounded-xl border-2 border-dashed border-amber-400/70 bg-white p-2">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none text-center text-xs font-bold tracking-[0.25em] text-amber-700/80 py-1 uppercase"
        >
          ★ SAMPLE · DEMO ONLY · NOT POSTED ★
        </div>
        <TransactionReceipt model={receiptModel} />
      </div>

      {order.receipts.length > 0 && (
        <Card className="p-4 space-y-3 border-2 border-dashed border-amber-400/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-primary">
              Simulated Goods Receipt Notes (GRN Preview — NOT POSTED)
            </h3>
            <Badge variant="warning">SAMPLE · NO STOCK UPDATED</Badge>
          </div>
          {order.receipts.map((grn) => (
            <div key={grn.id} className="rounded-lg border border-default bg-neutral-50 p-3 space-y-2 text-xs">
              <div className="flex flex-wrap justify-between gap-2 font-semibold text-primary">
                <span>
                  {grn.receiptNumber} · Challan: {grn.challanNumber}
                </span>
                <span>{grn.receiptDate}</span>
              </div>
              <p className="text-secondary">
                Officer: {grn.receivingOfficer} · Inspector: {grn.inspectorName}
              </p>
              {grn.lines.map((line) => (
                <div key={line.id} className="border-t border-default pt-2 space-y-1">
                  <div className="font-medium text-primary">
                    {line.productName}: Received {line.receivedQuantity} {line.unit} (Accepted{' '}
                    <span className="text-brand">{line.acceptedQuantity}</span> · Rejected{' '}
                    <span className="text-danger">{line.rejectedQuantity}</span> · Damaged{' '}
                    {line.damagedQuantity})
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-secondary">
                    {line.batches.map((b) => (
                      <span
                        key={b.id}
                        className="rounded border border-default bg-white px-2 py-0.5"
                      >
                        Batch: <strong>{b.batchNumber || '—'}</strong>
                        {b.manufacturingDate ? ` · Mfg: ${b.manufacturingDate}` : ''}
                        {b.expiryDate ? ` · Exp: ${b.expiryDate}` : ''}
                        {b.rejectionReason ? ` · Note: ${b.rejectionReason}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
