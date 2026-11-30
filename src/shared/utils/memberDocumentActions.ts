import { API_BASE_URL } from '../config/env';

/**
 * Fetches an authenticated binary document stream using HttpOnly cookies and X-Active-Fpc-Id
 * header (never placing tokens or PII in query URLs) and either opens an inline preview tab or
 * triggers a browser file download.
 */
export async function openOrDownloadAuthenticatedDocument(params: {
  endpointPath: string;
  fileName: string;
  activeFpcId?: string | null;
  download?: boolean;
}): Promise<void> {
  const { endpointPath, fileName, activeFpcId, download = false } = params;
  const separator = endpointPath.includes('?') ? '&' : '?';
  const url = `${API_BASE_URL}${endpointPath}${download ? `${separator}download=true` : ''}`;

  let previewTab: Window | null = null;
  if (!download && typeof window !== 'undefined') {
    try {
      previewTab = window.open('about:blank', '_blank');
    } catch {
      previewTab = null;
    }
  }

  const headers: Record<string, string> = {};
  if (activeFpcId) {
    headers['X-Active-Fpc-Id'] = activeFpcId;
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const blob = await response.blob();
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
