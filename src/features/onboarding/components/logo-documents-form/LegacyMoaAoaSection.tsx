import { Eye, Download, History } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Badge } from '../../../../shared/components/Badge';
import type { LogoDocumentActions } from './useLogoDocumentActions';

export interface LegacyMoaAoaSectionProps {
  legacyMoaAoaFileName: string;
  legacyMoaAoaDocId?: string;
  fpcId?: string;
  documentActions: LogoDocumentActions;
}

export const LegacyMoaAoaSection = ({
  legacyMoaAoaFileName,
  legacyMoaAoaDocId,
  fpcId,
  documentActions,
}: LegacyMoaAoaSectionProps) => {
  const { isFetchingContent, handleOpenHistoryModal, handlePreviewDocument, handleDownloadDocument } =
    documentActions;

  return (
    <div className="mt-5 rounded-2xl border border-amber-200/90 bg-amber-50/60 p-4 sm:p-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <h5 className="font-semibold text-sm text-amber-950">
            Legacy Combined ROC MOA & AOA Document (Preserved Baseline)
          </h5>
        </div>
        <Badge variant="warning" size="sm">
          Legacy Original (Read-Only)
        </Badge>
      </div>
      <p className="text-xs text-amber-900">
        Historical file: <span className="font-medium">{legacyMoaAoaFileName}</span>. Preserved untouched for audit compliance; new uploads use the separate ROC, MOA, and AOA cards above.
      </p>
      {legacyMoaAoaDocId && fpcId && (
        <div className="flex items-center gap-2 pt-1 flex-wrap">
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => handlePreviewDocument(legacyMoaAoaDocId)}
            disabled={isFetchingContent}
            leadingIcon={<Eye className="w-3.5 h-3.5" />}
            className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
          >
            Preview Legacy File
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => handleDownloadDocument(legacyMoaAoaDocId, legacyMoaAoaFileName)}
            disabled={isFetchingContent}
            leadingIcon={<Download className="w-3.5 h-3.5" />}
            className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
          >
            Download
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => handleOpenHistoryModal('Legacy Combined ROC MOA & AOA', 'MoaAoa', 'moaAoaDocName')}
            leadingIcon={<History className="w-3.5 h-3.5 text-amber-800" />}
            className="rounded-lg text-xs font-semibold bg-white text-amber-950 border border-amber-300 hover:bg-amber-100"
          >
            View Legacy History
          </Button>
        </div>
      )}
    </div>
  );
};
