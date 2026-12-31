import { createUploadItemId } from '../../../shared/hooks/useUploadQueue';

export type DirectorDocumentField = 'aadhaarDocName' | 'panDocName' | 'voterIdDocName';

export interface DirectorDocumentRecord {
  aadhaarDocName?: string;
  aadhaarDocumentId?: string;
  panDocName?: string;
  panDocumentId?: string;
  voterIdDocName?: string;
  voterIdDocumentId?: string;
}

export interface UploadedDocumentRef {
  documentId: string;
  fileName: string;
}

export function getDirectorUploadItemId(upload: {
  documentType: string;
  directorKey: string;
  file: File;
}): string {
  return createUploadItemId(`${upload.documentType}:${upload.directorKey}`, upload.file);
}

export function hasDirectorDocument(
  director: DirectorDocumentRecord | undefined,
  field: DirectorDocumentField
): boolean {
  if (!director) return false;
  if (field === 'aadhaarDocName') return Boolean(director.aadhaarDocumentId);
  if (field === 'panDocName') return Boolean(director.panDocumentId);
  return Boolean(director.voterIdDocumentId);
}

export function assignDirectorDocument(
  director: DirectorDocumentRecord | undefined,
  field: DirectorDocumentField,
  uploaded: UploadedDocumentRef
): void {
  if (!director) return;
  if (field === 'aadhaarDocName') {
    director.aadhaarDocName = uploaded.fileName;
    director.aadhaarDocumentId = uploaded.documentId;
  } else if (field === 'panDocName') {
    director.panDocName = uploaded.fileName;
    director.panDocumentId = uploaded.documentId;
  } else {
    director.voterIdDocName = uploaded.fileName;
    director.voterIdDocumentId = uploaded.documentId;
  }
}

export function buildFpcDocumentFormData(args: {
  documentType: string;
  file: File;
  directorKey?: string;
  expiryDate?: string;
  amendmentNotes?: string;
}): FormData {
  const formData = new FormData();
  formData.append('documentType', args.documentType);
  formData.append('file', args.file, args.file.name);
  if (args.directorKey) formData.append('directorKey', args.directorKey);
  if (args.expiryDate) formData.append('expiryDate', args.expiryDate);
  if (args.amendmentNotes) formData.append('amendmentNotes', args.amendmentNotes);
  return formData;
}
