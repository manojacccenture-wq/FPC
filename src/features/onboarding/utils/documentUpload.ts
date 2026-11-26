import type { AddressLocationFormValues } from '../schemas/addressLocation.schema';
import type { LogoDocumentsFormValues } from '../schemas/logoDocuments.schema';
import {
  CANONICAL_DOCUMENT_TYPES,
  DOCUMENT_TYPE_BY_FIELD,
  EXPIRY_FIELD_BY_FIELD,
} from '../constants/documentTypes';
import { formatDateToISO } from '../../../shared/utils/date';

/** In-memory pending Step 6 file map; never persisted to Redux or storage. */
export interface AddressLocationFileMap {
  premisesPhoto?: File;
}

export interface UploadedPhotoRef {
  documentId: string;
  fileName: string;
}

export const MAX_PREMISES_PHOTO_MB = 5;
export const MAX_PREMISES_PHOTO_BYTES = MAX_PREMISES_PHOTO_MB * 1024 * 1024;
export const MAX_STATUTORY_PDF_MB = 5;
export const MAX_STATUTORY_PDF_BYTES = MAX_STATUTORY_PDF_MB * 1024 * 1024;
export const MAX_COMPANY_LOGO_MB = 2;
export const MAX_COMPANY_LOGO_BYTES = MAX_COMPANY_LOGO_MB * 1024 * 1024;

export function validateStatutoryPdfFile(file: File): string | null {
  if (file.size <= 0) {
    return 'The selected document is empty.';
  }
  if (file.size > MAX_STATUTORY_PDF_BYTES) {
    return `File size exceeds the ${MAX_STATUTORY_PDF_MB} MB limit.`;
  }
  const lowerName = file.name.trim().toLowerCase();
  const normalizedMime = file.type.trim().toLowerCase();
  if (!lowerName.endsWith('.pdf') || (normalizedMime && normalizedMime !== 'application/pdf')) {
    return 'Unsupported file type. Only PDF files are allowed.';
  }
  return null;
}

export function validateCompanyLogoFile(file: File): string | null {
  if (file.size <= 0) {
    return 'The selected logo file is empty.';
  }
  if (file.size > MAX_COMPANY_LOGO_BYTES) {
    return `Logo file size exceeds the ${MAX_COMPANY_LOGO_MB} MB limit.`;
  }
  return validatePremisesPhotoFile(file)?.replace(
    `${MAX_PREMISES_PHOTO_MB} MB`,
    `${MAX_COMPANY_LOGO_MB} MB`
  ) ?? null;
}

export const ACCEPTED_PREMISES_PHOTO_ACCEPT = 'image/png,image/jpeg,image/webp';

const ACCEPTED_PREMISES_PHOTO_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ACCEPTED_PREMISES_PHOTO_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

/**
 * Client-side convenience check matching the backend FileUploadPolicy for LocationPhoto.
 * Backend validation remains authoritative.
 */
export function validatePremisesPhotoFile(file: File): string | null {
  if (file.size <= 0) {
    return 'The selected photograph is empty.';
  }

  if (file.size > MAX_PREMISES_PHOTO_BYTES) {
    return `The selected photograph exceeds the ${MAX_PREMISES_PHOTO_MB} MB limit.`;
  }

  const lowerName = file.name.trim().toLowerCase();
  const hasValidExtension = ACCEPTED_PREMISES_PHOTO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const normalizedMime = file.type.trim().toLowerCase();
  const hasValidMime = !normalizedMime || ACCEPTED_PREMISES_PHOTO_MIME_TYPES.has(normalizedMime);

  if (!hasValidExtension || !hasValidMime) {
    return 'Unsupported file type. Allowed formats: PNG, JPG, JPEG, WebP.';
  }

  return null;
}

/**
 * Uploads a newly selected Step 6 business premises photograph if present and not already
 * uploaded for the exact File object (preventing duplicate uploads when retrying after failure).
 */
export async function resolveStepSixPhotoDraft(
  values: AddressLocationFormValues,
  files: AddressLocationFileMap | undefined,
  uploadedCache: WeakMap<File, UploadedPhotoRef>,
  performUpload: (file: File, documentType: string) => Promise<UploadedPhotoRef>
): Promise<AddressLocationFormValues> {
  const file = files?.premisesPhoto;
  if (!file) {
    return values;
  }

  const cached = uploadedCache.get(file);
  if (cached) {
    return {
      ...values,
      premisesPhotoId: cached.documentId,
      premisesPhotoName: cached.fileName,
    };
  }

  const uploaded = await performUpload(file, CANONICAL_DOCUMENT_TYPES.BusinessLocationPhoto);
  uploadedCache.set(file, uploaded);

  return {
    ...values,
    premisesPhotoId: uploaded.documentId,
    premisesPhotoName: uploaded.fileName,
  };
}

export interface StepFiveUploadResult {
  documentId: string;
  fileName: string;
}

/**
 * Uploads any newly selected Step 5 files with per-File deduplication and idempotency keys.
 * Preserves expiry dates and optional per-slot remarks; stops on failure while returning
 * any partial documentIds already uploaded so a subsequent retry never duplicates work.
 */
export async function resolveStepFiveDocumentUploads(
  values: LogoDocumentsFormValues | undefined,
  files: Partial<Record<keyof LogoDocumentsFormValues, File>> | undefined,
  existingDocumentIds: Record<string, string>,
  uploadedCache: WeakMap<File, StepFiveUploadResult>,
  idempotencyCache: WeakMap<File, string>,
  performUpload: (args: {
    fieldKey: keyof LogoDocumentsFormValues;
    documentType: string;
    file: File;
    expiryDate?: string;
    amendmentNotes?: string;
    idempotencyKey: string;
  }) => Promise<StepFiveUploadResult>
): Promise<{
  documentIds: Record<string, string>;
  clearedRemarks: Record<string, string>;
  failedFileName?: string;
  error?: unknown;
}> {
  const documentIds: Record<string, string> = { ...existingDocumentIds };
  const remainingRemarks: Record<string, string> = {};
  for (const [key, remark] of Object.entries(values?.remarks ?? {})) {
    if (typeof remark === 'string') {
      remainingRemarks[key] = remark;
    }
  }

  if (!files) {
    return { documentIds, clearedRemarks: remainingRemarks };
  }

  for (const [fieldKey, file] of Object.entries(files) as Array<
    [keyof LogoDocumentsFormValues, File | undefined]
  >) {
    if (!file) continue;

    const canonicalDocType = DOCUMENT_TYPE_BY_FIELD[fieldKey];
    if (!canonicalDocType) continue;

    const cached = uploadedCache.get(file);
    if (cached) {
      documentIds[fieldKey] = cached.documentId;
      delete remainingRemarks[fieldKey];
      continue;
    }

    let idempotencyKey = idempotencyCache.get(file);
    if (!idempotencyKey) {
      idempotencyKey = crypto.randomUUID();
      idempotencyCache.set(file, idempotencyKey);
    }

    const expiryField = EXPIRY_FIELD_BY_FIELD[fieldKey];
    const rawExpiry =
      expiryField && values
        ? (values[expiryField as keyof typeof values] as string | undefined)
        : undefined;
    const expiryDate = formatDateToISO(rawExpiry);
    const amendmentNotes = values?.remarks?.[fieldKey]?.trim() || undefined;

    try {
      const uploaded = await performUpload({
        fieldKey,
        documentType: canonicalDocType,
        file,
        expiryDate,
        amendmentNotes,
        idempotencyKey,
      });
      uploadedCache.set(file, uploaded);
      documentIds[fieldKey] = uploaded.documentId;
      delete remainingRemarks[fieldKey];
    } catch (error) {
      return {
        documentIds,
        clearedRemarks: remainingRemarks,
        failedFileName: file.name,
        error,
      };
    }
  }

  return { documentIds, clearedRemarks: remainingRemarks };
}
