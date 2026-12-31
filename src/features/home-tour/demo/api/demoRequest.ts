import type { FetchArgs } from '@reduxjs/toolkit/query';

export function toNumber(value: unknown, fallback: unknown = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  if (typeof fallback === 'number' && Number.isFinite(fallback)) return fallback;
  if (typeof fallback === 'string' && fallback.trim() !== '' && Number.isFinite(Number(fallback))) return Number(fallback);
  return 0;
}

export function toStringValue(value: unknown, fallback: unknown = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof fallback === 'string') return fallback;
  if (typeof fallback === 'number' || typeof fallback === 'boolean') return String(fallback);
  return '';
}

export function parseRequest(args: string | FetchArgs): {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  formData: FormData | null;
} {
  const url = typeof args === 'string' ? args : args.url;
  const method = (typeof args === 'object' && args.method ? args.method : 'GET').toUpperCase();
  const parsed = new URL(url, 'http://demo.local');
  const query = new URLSearchParams(parsed.search);
  if (typeof args === 'object' && args.params) {
    for (const [key, value] of Object.entries(args.params as Record<string, unknown>)) {
      if (value !== undefined && value !== null) query.set(key, String(value));
    }
  }
  const rawBody = typeof args === 'object' ? args.body : undefined;
  let body: Record<string, unknown> = {};
  let formData: FormData | null = null;
  if (typeof FormData !== 'undefined' && rawBody instanceof FormData) {
    formData = rawBody;
    formData.forEach((value, key) => {
      if (typeof value === 'string') body[key] = value;
      else if (value && typeof value === 'object' && 'name' in value) body[key] = value;
    });
  } else if (typeof rawBody === 'string') {
    try {
      const parsedBody: unknown = JSON.parse(rawBody);
      if (parsedBody && typeof parsedBody === 'object' && !Array.isArray(parsedBody)) {
        body = parsedBody as Record<string, unknown>;
      }
    } catch {
      body = {};
    }
  } else if (rawBody && typeof rawBody === 'object') {
    body = rawBody as Record<string, unknown>;
  }
  return { method, path: parsed.pathname.replace(/\/+$/, '') || '/', query, body, formData };
}

export function queryText(query: URLSearchParams, key: string): string {
  return (query.get(key) ?? '').trim();
}

export function includesText(value: unknown, needle: string): boolean {
  return toStringValue(value).toLowerCase().includes(needle.toLowerCase());
}

export function fileUploadInfo(formData: FormData | null, body: Record<string, unknown>): {
  fileName: string;
  contentType: string;
  sizeBytes: number;
} {
  const fileEntry = formData?.get('file') ?? formData?.get('document');
  if (fileEntry && typeof fileEntry === 'object' && 'name' in fileEntry && 'size' in fileEntry) {
    const file = fileEntry as File;
    return {
      fileName: file.name || 'sample-document.pdf',
      contentType: file.type || 'application/pdf',
      sizeBytes: file.size || 1024,
    };
  }
  return {
    fileName: toStringValue(body.fileName, 'sample-document.pdf'),
    contentType: toStringValue(body.contentType, 'application/pdf'),
    sizeBytes: toNumber(body.sizeBytes, 1024),
  };
}
