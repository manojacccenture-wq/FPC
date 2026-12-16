import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { Alert, Button } from '../../../../shared/components';
import { TransactionReceipt } from '../../../../shared/components/receipt';
import { PrintPortal } from '../../../../shared/components/print/PrintPortal';
import { useReceiptPrint } from '../../../../shared/hooks/useReceiptPrint';
import { useFpcLetterhead } from '../../../fpc/hooks/useFpcLetterhead';
import type { SalesDocumentDto } from '../../types/sales.types';
import { mapSalesOrderDocumentToReceipt } from '../../utils/salesOrderReceiptModel';

interface SalesOrderDocumentProps {
  document: SalesDocumentDto;
  onClose?: () => void;
  closeLabel?: string;
}

export function SalesOrderDocument({
  document: doc,
  onClose,
  closeLabel = 'Close',
}: SalesOrderDocumentProps) {
  const { order } = doc;
  const letterhead = useFpcLetterhead();
  const receipt = useMemo(
    () => mapSalesOrderDocumentToReceipt(doc, letterhead),
    [doc, letterhead]
  );
  const { handlePrint, handleDownloadPdf } = useReceiptPrint(
    `Purchase_Order_${order.orderNumber || order.id}`
  );

  const documentSheet = <TransactionReceipt model={receipt} />;

  return (
    <div className="space-y-4">
      <div className="receipt-print-hide">
        <Alert tone="success" variant="bordered">
          Purchase Order <strong>{order.orderNumber}</strong> has been created with status{' '}
          <strong>Pending Delivery</strong>. Stock has been reserved and will be deducted upon
          dispatch.
        </Alert>
      </div>

      {documentSheet}

      <div className="receipt-print-hide flex flex-wrap items-center justify-end gap-2.5 border-t border-default pt-4">
        <Button
          type="button"
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={handleDownloadPdf}
        >
          Download File (PDF)
        </Button>
        <Button
          type="button"
          variant="primary"
          leftIcon={<Printer className="h-4 w-4" />}
          onClick={handlePrint}
        >
          Print Purchase Order
        </Button>
        {onClose && (
          <Button type="button" variant="outline" onClick={onClose}>
            {closeLabel}
          </Button>
        )}
      </div>

      <PrintPortal>{documentSheet}</PrintPortal>
    </div>
  );
}
