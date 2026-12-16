import { useCallback } from 'react';

const sanitizePrintTitle = (value: string): string => {
  const sanitized = value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return sanitized || 'Receipt';
};

/**
 * Shared browser Print / Save-as-PDF actions for printable documents.
 * No PDF library is required; the browser print dialog handles PDF export.
 */
export function useReceiptPrint(fileName?: string) {
  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleDownloadPdf = useCallback(() => {
    if (!fileName || !fileName.trim()) {
      window.print();
      return;
    }

    const previousTitle = document.title;
    const nextTitle = sanitizePrintTitle(fileName);
    let restored = false;

    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };

    document.title = nextTitle;
    window.addEventListener('afterprint', restoreTitle);
    try {
      window.print();
    } finally {
      // Fallback for environments where `afterprint` does not fire.
      window.setTimeout(restoreTitle, 1000);
    }
  }, [fileName]);

  return { handlePrint, handleDownloadPdf };
}
