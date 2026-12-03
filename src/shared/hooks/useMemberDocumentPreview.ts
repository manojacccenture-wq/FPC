import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppSelector } from '../../app/store/hooks';
import { MEMBER_DOCUMENT_ENDPOINTS } from '../api/endpoints/identity.endpoints';
import { fetchAuthenticatedDocumentBlob } from '../utils/memberDocumentActions';

export interface MemberDocumentPreview {
  /** Object URL for the stored document, or null while loading/unavailable. */
  url: string | null;
}

interface PreviewState {
  documentId: string | null;
  url: string | null;
}

/**
 * Turns a stored member document into an `<img src>` compatible object URL.
 *
 * The document content endpoint is authenticated with HttpOnly cookies and the
 * active FPC header, so a plain `src` URL cannot be used. Object URLs are kept in
 * a ref (UI-only state) and revoked when this hook unmounts; a failed or
 * unreachable document simply yields `url: null` so callers render their own
 * placeholder instead of a broken image.
 *
 * This is the minimal external-synchronisation effect: a browser fetch that
 * React cannot derive during render.
 */
export function useMemberDocumentPreview(documentId?: string | null): MemberDocumentPreview {
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId);
  const [preview, setPreview] = useState<PreviewState>({ documentId: null, url: null });
  const objectUrlsRef = useRef<string[]>([]);

  const revokeAll = useCallback(() => {
    objectUrlsRef.current.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    objectUrlsRef.current = [];
  }, []);

  useEffect(() => () => revokeAll(), [revokeAll]);

  useEffect(() => {
    if (!documentId) return;

    let cancelled = false;

    fetchAuthenticatedDocumentBlob({
      endpointPath: MEMBER_DOCUMENT_ENDPOINTS.CONTENT(documentId),
      activeFpcId,
    })
      .then((blob) => {
        if (cancelled) return;
        revokeAll();
        const objectUrl = URL.createObjectURL(blob);
        objectUrlsRef.current.push(objectUrl);
        setPreview({ documentId, url: objectUrl });
      })
      .catch(() => {
        if (!cancelled) setPreview({ documentId, url: null });
      });

    return () => {
      cancelled = true;
    };
  }, [documentId, activeFpcId, revokeAll]);

  // A URL is only valid for the document it was fetched for.
  const url = preview.documentId === (documentId ?? null) ? preview.url : null;

  return { url };
}
