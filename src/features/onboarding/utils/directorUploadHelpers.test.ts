import { describe, expect, it } from 'vitest';
import {
  assignDirectorDocument,
  buildFpcDocumentFormData,
  hasDirectorDocument,
  type DirectorDocumentRecord,
} from './directorUploadHelpers';

describe('directorUploadHelpers', () => {
  it('checks and assigns all three director document fields', () => {
    const director: DirectorDocumentRecord = {};

    expect(hasDirectorDocument(director, 'aadhaarDocName')).toBe(false);
    assignDirectorDocument(director, 'aadhaarDocName', {
      documentId: 'doc-a',
      fileName: 'aadhaar.pdf',
    });
    expect(hasDirectorDocument(director, 'aadhaarDocName')).toBe(true);
    expect(director.aadhaarDocName).toBe('aadhaar.pdf');
    expect(director.aadhaarDocumentId).toBe('doc-a');

    assignDirectorDocument(director, 'panDocName', {
      documentId: 'doc-p',
      fileName: 'pan.pdf',
    });
    expect(hasDirectorDocument(director, 'panDocName')).toBe(true);

    assignDirectorDocument(director, 'voterIdDocName', {
      documentId: 'doc-v',
      fileName: 'voter.pdf',
    });
    expect(hasDirectorDocument(director, 'voterIdDocName')).toBe(true);
    expect(hasDirectorDocument(undefined, 'panDocName')).toBe(false);
  });

  it('builds FormData with optional directorKey, expiryDate, and amendmentNotes', () => {
    const file = new File(['content'], 'doc.pdf', { type: 'application/pdf' });
    const formData = buildFpcDocumentFormData({
      documentType: 'DirectorAadhaar',
      file,
      directorKey: 'dir-1',
      expiryDate: '2030-01-01',
      amendmentNotes: 'Renewed',
    });

    expect(formData.get('documentType')).toBe('DirectorAadhaar');
    const uploadedFile = formData.get('file') as File;
    expect(uploadedFile).toBeInstanceOf(File);
    expect(uploadedFile.name).toBe('doc.pdf');
    expect(formData.get('directorKey')).toBe('dir-1');
    expect(formData.get('expiryDate')).toBe('2030-01-01');
    expect(formData.get('amendmentNotes')).toBe('Renewed');
  });
});
