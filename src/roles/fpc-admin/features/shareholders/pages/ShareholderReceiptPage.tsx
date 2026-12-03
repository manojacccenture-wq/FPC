import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { Alert, Badge, Button } from '../../../../../shared/components';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { useGetShareholderByIdQuery } from '../../../../../features/shareholders/api/shareholdersApi';
import { useFpcLetterhead } from '../../../../../features/fpc/hooks/useFpcLetterhead';
import { PrintPortal } from '../../../../../features/farmers/components/print/PrintPortal';
import { ShareholderReceiptSheet } from '../../../../../features/shareholders/components/receipt/ShareholderReceiptSheet';
import { ShareholderReceiptDocument } from '../../../../../features/shareholders/components/receipt/ShareholderReceiptDocument';

/**
 * Post-submission Shareholder Registration Receipt page.
 *
 * Only renders an official receipt when the backend confirms the record is
 * `Submitted` or `Approved`. `Draft` records are blocked.
 */
export const ShareholderReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: shareholder, isLoading, isError } = useGetShareholderByIdQuery(id ?? '', {
    skip: !id,
  });
  const letterhead = useFpcLetterhead();

  if (isLoading) {
    return <GlobalLoadingOverlay isOpen message="Loading shareholder receipt…" />;
  }

  if (isError || !shareholder) {
    return (
      <div className="section-flow space-y-4">
        <Alert tone="danger" variant="soft" size="sm">
          The shareholder record could not be loaded, so no receipt can be displayed.
        </Alert>
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/fpc/shareholders')}
        >
          Back to Shareholders
        </Button>
      </div>
    );
  }

  const isSubmittedOrApproved =
    shareholder.status === 'Approved' || shareholder.status === 'Submitted';

  if (!isSubmittedOrApproved) {
    return (
      <div className="section-flow space-y-4">
        <Alert tone="warning" variant="soft" size="sm">
          This shareholder registration is still a Draft and has not been submitted yet.
        </Alert>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(`/fpc/shareholders/${shareholder.id}`)}
          >
            Return to Registration
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate('/fpc/shareholders')}>
            Back to Shareholders
          </Button>
        </div>
      </div>
    );
  }

  const safeMemberId = (shareholder.shareholderCode || shareholder.id).replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleDownloadPdf = () => {
    const previousTitle = document.title;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    document.title = `Shareholder_Registration_Receipt_${safeMemberId}`;
    window.addEventListener('afterprint', restoreTitle);
    try {
      window.print();
    } finally {
      // Fallback in environments where `afterprint` does not fire synchronously/automatically.
      setTimeout(restoreTitle, 1000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="section-flow space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/fpc/shareholders')}
          >
            Back to Shareholders
          </Button>
          <Badge variant={shareholder.status === 'Approved' ? 'success' : 'info'} size="sm">
            {shareholder.status}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Download className="w-4 h-4" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Printer className="w-4 h-4" />}
            onClick={handlePrint}
          >
            Print Receipt
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/fpc/shareholders')}>
            Close Receipt
          </Button>
        </div>
      </div>

      <ShareholderReceiptSheet shareholder={shareholder} letterhead={letterhead} />

      <PrintPortal>
        <ShareholderReceiptDocument shareholder={shareholder} letterhead={letterhead} />
      </PrintPortal>
    </div>
  );
};

export default ShareholderReceiptPage;
