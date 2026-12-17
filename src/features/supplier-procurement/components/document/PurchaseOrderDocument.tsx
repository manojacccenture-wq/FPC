import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { Alert, Button } from '../../../../shared/components';
import { TransactionReceipt } from '../../../../shared/components/receipt';
import { PrintPortal } from '../../../../shared/components/print/PrintPortal';
import { useReceiptPrint } from '../../../../shared/hooks/useReceiptPrint';
import { useFpcLetterhead } from '../../../fpc/hooks/useFpcLetterhead';
import type { PurchaseOrderDocumentDto } from '../../types/supplierProcurement.types';
import { mapPurchaseOrderDocumentToReceipt } from '../../utils/purchaseOrderReceiptModel';

export interface PurchaseOrderDocumentProps {
  document: PurchaseOrderDocumentDto;
  showCreateBanner?: boolean;
  onClose?: () => void;
  closeLabel?: string;
}

export function PurchaseOrderDocument({
  document: doc,
  showCreateBanner = false,
  onClose,
  closeLabel = 'Close',
}: PurchaseOrderDocumentProps) {
  const { order } = doc;
  const letterhead = useFpcLetterhead();
  const receipt = useMemo(
    () => mapPurchaseOrderDocumentToReceipt(doc, letterhead),
    [doc, letterhead]
  );
  const { handlePrint, handleDownloadPdf } = useReceiptPrint(
    `Purchase_Order_${order.poNumber || order.id}`
  );

  const documentSheet = <TransactionReceipt model={receipt} />;

  return (
    <div className="space-y-3">
      {showCreateBanner && (
        <div className="receipt-print-hide sp-document-banner">
          <Alert tone="success" variant="bordered">
            Purchase Order <strong>{order.poNumber}</strong> has been created with status{' '}
            <strong>Pending Delivery</strong>. Inventory will be updated upon goods receipt.
          </Alert>
        </div>
      )}

      {documentSheet}

      <div className="receipt-print-hide sp-document-actions">
        <Button
          type="button"
          variant="outline"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={handleDownloadPdf}
        >
          Download File
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Printer className="h-3.5 w-3.5" />}
          onClick={handlePrint}
        >
          Print Purchase Order
        </Button>
        {onClose && (
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {closeLabel}
          </Button>
        )}
      </div>

      <PrintPortal>{documentSheet}</PrintPortal>
    </div>
  );
}
