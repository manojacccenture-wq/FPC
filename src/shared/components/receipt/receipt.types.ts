import type { AlertTone } from '../Alert';

export interface ReceiptDateLineModel {
  label: string;
  value: string;
}

export interface ReceiptHeaderModel {
  companyName: string;
  registeredOffice?: string | null;
  registrationLine?: string | null;
  contactLine?: string | null;
  logoUrl?: string | null;
  logoInitials?: string | null;
  documentTitle: string;
  documentNumberLabel?: string | null;
  documentNumber?: string | null;
  dates: ReadonlyArray<ReceiptDateLineModel>;
  status?: string | null;
  statusLabel?: string | null;
}

export interface ReceiptPartyFieldModel {
  label: string;
  value: string;
  strong?: boolean;
}

export interface ReceiptPartyModel {
  title: string;
  name?: string | null;
  fields: ReadonlyArray<ReceiptPartyFieldModel>;
  footer?: string | null;
}

export interface ReceiptLineItemModel {
  id: string;
  description: string;
  descriptionMeta?: string | null;
  categoryLabel?: string | null;
  quantity: string;
  quantityMeta?: string | null;
  unitRate: number;
  gstRatePercent: number;
  gstMeta?: string | null;
  gstAmount: number;
  totalAmount: number;
}

export interface ReceiptCalloutModel {
  tone: AlertTone;
  title: string;
  body: string;
}

export interface ReceiptNoteModel {
  title: string;
  lines: ReadonlyArray<string>;
}

export interface ReceiptSummaryModel {
  amountInWords: string;
  callout?: ReceiptCalloutModel | null;
  notes?: ReadonlyArray<ReceiptNoteModel>;
  subtotalLabel?: string;
  subtotalAmount: number;
  gstLabel?: string;
  totalGstAmount: number;
  grandTotalLabel?: string;
  grandTotalAmount: number;
}

export interface ReceiptFooterModel {
  termsTitle: string;
  terms: ReadonlyArray<string>;
  signatoryRole?: string | null;
  signatoryName: string;
}

export interface TransactionReceiptModel {
  header: ReceiptHeaderModel;
  parties: ReadonlyArray<ReceiptPartyModel>;
  lines: ReadonlyArray<ReceiptLineItemModel>;
  summary: ReceiptSummaryModel;
  footer: ReceiptFooterModel;
}
