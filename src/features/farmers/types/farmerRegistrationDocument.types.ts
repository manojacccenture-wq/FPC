/**
 * Shape of the printed A4 farmer registration form.
 *
 * The document is a pure function of this model: every value is already a
 * display string and already masked where required, so the React component
 * never formats, derives or interprets farmer data.
 */

/** One label/value pair inside a fields section. */
export interface FarmerDocumentField {
  label: string;
  value: string;
  /** Grid units consumed by the label cell (default 1). */
  labelSpan?: number;
  /** Grid units consumed by the value cell (default 1). */
  valueSpan?: number;
  /** Render the value in the document's monospace style (Aadhaar, account, IFSC). */
  mono?: boolean;
}

/** Numbered section rendered as a grid of label/value cells. */
export interface FarmerDocumentFieldsSection {
  kind: 'fields';
  number: number;
  title: string;
  /** Grid units per row; each row's spans must add up to this number. */
  columns: number;
  rows: FarmerDocumentField[][];
}

/** Numbered section rendered as a repeating-header table. */
export interface FarmerDocumentTableSection {
  kind: 'table';
  number: number;
  title: string;
  headers: string[];
  /** Column widths in CSS units, one per header. */
  columnWidths: string[];
  rows: string[][];
}

export type FarmerDocumentSection = FarmerDocumentFieldsSection | FarmerDocumentTableSection;

export interface FarmerDocumentLetterhead {
  fpcName: string;
  addressLines: string[];
  contactLine: string;
  logoUrl: string | null;
  /** Fallback shown inside the logo circle when no logo is available. */
  initials: string;
}

export interface FarmerRegistrationDocumentModel {
  letterhead: FarmerDocumentLetterhead;
  /** Farmer portrait object URL; null prints the existing photograph placeholder. */
  photoUrl?: string | null;
  /** Title lines, rendered uppercase. */
  titleLines: string[];
  /** Grey instruction lines under the title. */
  instructionLines: string[];
  sections: FarmerDocumentSection[];
  consentLine: string;
  consentStatus: string;
  signatures: {
    farmer: string;
    fieldStaff: string;
    authorisedRepresentative: string;
  };
  closing: {
    date: string;
    place: string;
    verificationStatus: string;
    serialNumber: string;
    assignedFpc: string;
  };
}
