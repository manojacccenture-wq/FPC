import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';
import type { FpcLogoDocumentsFormData } from '../../types';

/** Selected files held in component state only; never persisted to storage. */
export type LogoDocumentsFileMap = Partial<Record<keyof LogoDocumentsFormValues, File>>;

export interface StoredFpcDocument {
  id: string;
  documentType: string;
  fileName: string;
  expiryDate?: string | null;
  storagePath?: string | null;
  uploadStatus?: string | null;
  documentSlotKey?: string | null;
  directorKey?: string | null;
  versionNumber?: number | null;
  isLatest?: boolean | null;
  amendmentNotes?: string | null;
}

export type Step5FieldKey = Exclude<keyof LogoDocumentsFormValues, 'remarks'>;

export interface StatutoryDocConfig {
  key: Step5FieldKey;
  title: string;
  documentType: string;
  expiryKey?: Step5FieldKey;
  expiryLabel?: string;
}

export const STATUTORY_DOCUMENTS: StatutoryDocConfig[] = [
  { key: 'incorporationCertName', title: 'Certificate of Incorporation', documentType: 'CertificateOfIncorporation' },
  { key: 'panCertName', title: 'Company PAN Certificate', documentType: 'PanCard' },
  { key: 'gstinCertName', title: 'GSTIN Certificate', documentType: 'GstinCertificate' },
  {
    key: 'fssaiLicenseName',
    title: 'FSSAI Food Safety License',
    documentType: 'FssaiLicense',
    expiryKey: 'fssaiExpiryDate',
    expiryLabel: 'FSSAI License Expiry Date',
  },
  {
    key: 'seedLicenseName',
    title: 'Seed Production/Distribution License',
    documentType: 'SeedLicense',
    expiryKey: 'seedLicenseExpiryDate',
    expiryLabel: 'Seed License Expiry Date',
  },
  {
    key: 'fertilizerLicenseName',
    title: 'Fertilizer Retail/Wholesale License',
    documentType: 'FertilizerLicense',
    expiryKey: 'fertilizerLicenseExpiryDate',
    expiryLabel: 'Fertilizer License Expiry Date',
  },
  { key: 'rocDocName', title: 'ROC Documents', documentType: 'RocStatutoryFiling' },
  { key: 'moaDocName', title: 'MOA Documents', documentType: 'MemorandumOfAssociation' },
  { key: 'aoaDocName', title: 'AOA Documents', documentType: 'ArticlesOfAssociation' },
  { key: 'boardResolutionDocName', title: 'Board Resolution / Supporting Documents', documentType: 'BoardResolution' },
];

export const buildLogoDocumentsFormValues = (
  initialData?: Partial<FpcLogoDocumentsFormData> | null
): LogoDocumentsFormValues => ({
  logoFileName: initialData?.logoFileName || '',
  incorporationCertName: initialData?.incorporationCertName || '',
  panCertName: initialData?.panCertName || '',
  gstinCertName: initialData?.gstinCertName || '',
  fssaiLicenseName: initialData?.fssaiLicenseName || '',
  fssaiExpiryDate: initialData?.fssaiExpiryDate || '',
  seedLicenseName: initialData?.seedLicenseName || '',
  seedLicenseExpiryDate: initialData?.seedLicenseExpiryDate || '',
  fertilizerLicenseName: initialData?.fertilizerLicenseName || '',
  fertilizerLicenseExpiryDate: initialData?.fertilizerLicenseExpiryDate || '',
  rocDocName: initialData?.rocDocName || '',
  moaDocName: initialData?.moaDocName || '',
  aoaDocName: initialData?.aoaDocName || '',
  moaAoaDocName: initialData?.moaAoaDocName || '',
  boardResolutionDocName: initialData?.boardResolutionDocName || '',
  remarks: initialData?.remarks || {},
});
