import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button } from '../../../../shared/components';
import { TransactionReceipt } from '../../../../shared/components/receipt';
import { PrintPortal } from '../../../../shared/components/print/PrintPortal';
import { useReceiptPrint } from '../../../../shared/hooks/useReceiptPrint';
import { useFpcLetterhead } from '../../../fpc/hooks/useFpcLetterhead';
import type { FarmerPurchaseDocumentDto } from '../../types/farmerPurchase.types';
import { mapFarmerPurchaseDocumentToReceipt } from '../../utils/farmerPurchaseReceiptModel';

export function FarmerPurchaseDocument({ document: doc }: { document: FarmerPurchaseDocumentDto }) {
  const letterhead = useFpcLetterhead();
  const receipt = useMemo(
    () => mapFarmerPurchaseDocumentToReceipt(doc, letterhead),
    [doc, letterhead]
  );
  const { handlePrint, handleDownloadPdf } = useReceiptPrint(
    `Farmer_Issue_Receipt_${doc.purchase.receiptNumber || doc.purchase.id}`
  );
  const sheet = <TransactionReceipt model={receipt} />;

  return (
    <div className="space-y-3">
      {sheet}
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
          Print Receipt
        </Button>
      </div>
      <PrintPortal>{sheet}</PrintPortal>
    </div>
  );
}
