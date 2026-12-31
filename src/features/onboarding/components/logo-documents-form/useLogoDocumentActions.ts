import { useState } from 'react';
import { useLazyGetFpcDocumentContentQuery } from '../../../fpc/api/fpcApi';
import { buildSlotKey } from '../../constants/documentTypes';
import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';

export interface ActiveHistoryModalState {
  isOpen: boolean;
  slotTitle: string;
  documentType: string;
  slotKey: string;
  fieldKey: keyof LogoDocumentsFormValues;
}

export function useLogoDocumentActions(fpcId?: string) {
  const [triggerGetContent, { isLoading: isFetchingContent }] = useLazyGetFpcDocumentContentQuery();

  const [activeHistoryModal, setActiveHistoryModal] = useState<ActiveHistoryModalState | null>(null);

  const handleOpenHistoryModal = (
    title: string,
    documentType: string,
    fieldKey: keyof LogoDocumentsFormValues
  ) => {
    setActiveHistoryModal({
      isOpen: true,
      slotTitle: title,
      documentType,
      slotKey: buildSlotKey(documentType),
      fieldKey,
    });
  };

  const closeHistoryModal = () => setActiveHistoryModal(null);

  const handlePreviewDocument = async (documentId: string) => {
    if (!fpcId) return;

    // Open a blank tab synchronously within user gesture context to avoid popup blocker
    let previewTab: Window | null = null;
    try {
      previewTab = window.open('about:blank', '_blank');
    } catch (popupErr) {
      console.warn('Browser popup blocked', popupErr);
    }

    try {
      const blob = await triggerGetContent({ fpcId, documentId, download: false }).unwrap();
      const objectUrl = URL.createObjectURL(blob);
      if (previewTab && !previewTab.closed) {
        previewTab.location.href = objectUrl;
      } else {
        window.open(objectUrl, '_blank');
      }
      setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
    } catch (err) {
      console.error('Failed to preview document', err);
      if (previewTab && !previewTab.closed) {
        previewTab.close();
      }
      alert('Failed to retrieve document for preview.');
    }
  };

  const handleDownloadDocument = async (documentId: string, fileName: string) => {
    if (!fpcId) return;
    try {
      const blob = await triggerGetContent({ fpcId, documentId, download: true }).unwrap();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch (err) {
      console.error('Failed to download document', err);
      alert('Failed to download document from server.');
    }
  };

  return {
    isFetchingContent,
    activeHistoryModal,
    closeHistoryModal,
    handleOpenHistoryModal,
    handlePreviewDocument,
    handleDownloadDocument,
  };
}

export type LogoDocumentActions = ReturnType<typeof useLogoDocumentActions>;
