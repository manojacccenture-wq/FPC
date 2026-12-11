import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { Alert, Badge, Button } from '../../../../../shared/components';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { useGetShareholderCertificateQuery } from '../../../../../features/shareholders/api/shareholdersApi';
import { useFpcLetterhead } from '../../../../../features/fpc/hooks/useFpcLetterhead';
import { PrintPortal } from '../../../../../features/farmers/components/print/PrintPortal';
import { ShareholderCertificateDocument } from '../../../../../features/shareholders/components/certificate/ShareholderCertificateDocument';
import { API_BASE_URL } from '../../../../../shared/config/env';
import { FPC_ENDPOINTS } from '../../../../../shared/api/endpoints/fpc.endpoints';

/**
 * Printable / Save-as-PDF A4 Landscape Share Certificate page for Approved shareholders.
 */
export const ShareholderCertificatePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    data: certificate,
    isLoading,
    isError,
    error,
  } = useGetShareholderCertificateQuery(id ?? '', {
    skip: !id,
  });
  const letterhead = useFpcLetterhead();

  if (isLoading) {
    return <GlobalLoadingOverlay isOpen message="Loading share certificate…" />;
  }

  if (isError || !certificate) {
    const apiStatus = (error as { status?: number })?.status;
    const message =
      apiStatus === 409
        ? 'Share Certificate is only available after the shareholder registration and share allotment have been approved.'
        : 'The share certificate could not be loaded for this shareholder.';

    return (
      <div className="section-flow space-y-4">
        <Alert tone={apiStatus === 409 ? 'warning' : 'danger'} variant="soft" size="sm">
          {message}
        </Alert>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/fpc/shareholders')}
          >
            Back to Shareholders
          </Button>
          {id && (
            <Button variant="ghost" size="sm" onClick={() => navigate(`/fpc/shareholders/${id}`)}>
              View Shareholder
            </Button>
          )}
        </div>
      </div>
    );
  }

  const safeMemberId = (certificate.shareholderCode || certificate.shareholderId).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );

  const logoUrl = certificate.companyLogoDocumentId
    ? `${API_BASE_URL}${FPC_ENDPOINTS.DOCUMENT_CONTENT(certificate.fpcId, certificate.companyLogoDocumentId)}`
    : letterhead.logoUrl;

  const handleDownloadPdf = () => {
    const previousTitle = document.title;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    document.title = `Share_Certificate_${safeMemberId}`;
    window.addEventListener('afterprint', restoreTitle);
    try {
      window.print();
    } finally {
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
          <Badge variant="success" size="sm">
            Approved · {certificate.totalShares} Shares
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
            variant="primary"
            size="sm"
            leadingIcon={<Printer className="w-4 h-4" />}
            onClick={handlePrint}
          >
            Print Certificate
          </Button>
        </div>
      </div>

      {/* Screen preview of the exact A4 Landscape Share Certificate */}
      <div className="share-cert-preview-frame no-print">
        <ShareholderCertificateDocument certificate={certificate} logoUrl={logoUrl} />
      </div>

      {/* Print-only A4 Landscape portal */}
      <PrintPortal>
        <div className="share-cert-print-host">
          <ShareholderCertificateDocument certificate={certificate} logoUrl={logoUrl} />
        </div>
      </PrintPortal>
    </div>
  );
};

export default ShareholderCertificatePage;
