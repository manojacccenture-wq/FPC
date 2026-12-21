import { API_BASE_URL } from '../config/env';
import { isDemoModeActive } from '../../features/home-tour/demo/demoMode';

/**
 * Fetches an authenticated binary document stream using HttpOnly cookies and X-Active-Fpc-Id
 * header (never placing tokens or PII in query URLs) and either opens an inline preview tab or
 * triggers a browser file download.
 */
/**
 * Fetches an authenticated document stream as a Blob using the same cookie +
 * `X-Active-Fpc-Id` transport as the open/download helper below. Used by inline
 * image previews (e.g. the farmer photograph), which need a Blob to build an
 * object URL instead of navigating to the endpoint.
 */
export async function fetchAuthenticatedDocumentBlob(params: {
  endpointPath: string;
  activeFpcId?: string | null;
}): Promise<Blob> {
  if (isDemoModeActive()) {
    return new Blob(['Sample demo document (DEMO MODE - SAMPLE ONLY, NOT POSTED).'], {
      type: 'application/pdf',
    });
  }
  const headers: Record<string, string> = {};
  if (params.activeFpcId) {
    headers['X-Active-Fpc-Id'] = params.activeFpcId;
  }

  const response = await fetch(`${API_BASE_URL}${params.endpointPath}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.blob();
}

export async function openOrDownloadAuthenticatedDocument(params: {
  endpointPath: string;
  fileName: string;
  activeFpcId?: string | null;
  download?: boolean;
}): Promise<void> {
  const { endpointPath, fileName, activeFpcId, download = false } = params;

  let previewTab: Window | null = null;
  if (!download && typeof window !== 'undefined') {
    try {
      previewTab = window.open('about:blank', '_blank');
    } catch {
      previewTab = null;
    }
  }

  try {
    const separator = endpointPath.includes('?') ? '&' : '?';
    const blob = await fetchAuthenticatedDocumentBlob({
      endpointPath: `${endpointPath}${download ? `${separator}download=true` : ''}`,
      activeFpcId,
    });
    const objectUrl = URL.createObjectURL(blob);

    if (download) {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      return;
    }

    if (previewTab && !previewTab.closed) {
      previewTab.location.href = objectUrl;
    } else {
      window.open(objectUrl, '_blank');
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000);
  } catch (err) {
    if (previewTab && !previewTab.closed) {
      previewTab.close();
    }
    throw err;
  }
}
