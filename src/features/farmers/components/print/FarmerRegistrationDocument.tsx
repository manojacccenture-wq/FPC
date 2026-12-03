import type { FC } from 'react';
import type {
  FarmerDocumentFieldsSection,
  FarmerDocumentTableSection,
  FarmerRegistrationDocumentModel,
} from '../../types/farmerRegistrationDocument.types';
import { DOCUMENT_DECLARATION_TEXT } from '../../services/farmerRegistrationDocumentMapper';

export interface FarmerRegistrationDocumentProps {
  model: FarmerRegistrationDocumentModel;
}

const FieldsSection: FC<{ section: FarmerDocumentFieldsSection }> = ({ section }) => (
  <section className="a4-section">
    <h2 className="a4-section-title">
      {section.number}. {section.title}
    </h2>
    <table className="a4-table">
      <tbody>
        {section.rows.map((row, rowIndex) => (
          <tr className="a4-table-row" key={`${section.number}-row-${rowIndex}`}>
            {row.map((field, fieldIndex) => (
              <FieldCells
                key={`${section.number}-row-${rowIndex}-field-${fieldIndex}`}
                label={field.label}
                value={field.value}
                labelSpan={field.labelSpan ?? 1}
                valueSpan={field.valueSpan ?? 1}
                mono={field.mono}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);

const FieldCells: FC<{
  label: string;
  value: string;
  labelSpan: number;
  valueSpan: number;
  mono?: boolean;
}> = ({ label, value, labelSpan, valueSpan, mono }) => (
  <>
    <th className="a4-cell-label" colSpan={labelSpan} scope="row">
      {label}
    </th>
    <td className={`a4-cell-value${mono ? ' a4-mono' : ''}`} colSpan={valueSpan}>
      {value || '\u00A0'}
    </td>
  </>
);

const TableSection: FC<{ section: FarmerDocumentTableSection }> = ({ section }) => (
  <section className="a4-section">
    <h2 className="a4-section-title">
      {section.number}. {section.title}
    </h2>
    <table className="a4-table">
      <colgroup>
        {section.columnWidths.map((width, index) => (
          <col key={`${section.number}-col-${index}`} style={{ width }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {section.headers.map((header) => (
            <th className="a4-table-head" key={`${section.number}-head-${header}`} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {section.rows.map((row, rowIndex) => (
          <tr className="a4-table-row" key={`${section.number}-data-${rowIndex}`}>
            {row.map((cell, cellIndex) => (
              <td key={`${section.number}-data-${rowIndex}-${cellIndex}`}>{cell || '\u00A0'}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);

/**
 * The A4 farmer registration application form.
 *
 * Purely presentational: every value comes from `FarmerRegistrationDocumentModel`,
 * which is produced by `farmerRegistrationDocumentMapper` from live form state
 * (before submission) or persisted API records (after submission).
 */
export const FarmerRegistrationDocument: FC<FarmerRegistrationDocumentProps> = ({ model }) => {
  const { letterhead, signatures, closing } = model;

  return (
    <article className="a4-doc">
      <header className="a4-letterhead">
        <div className="a4-letterhead-logo">
          {letterhead.logoUrl ? (
            <img src={letterhead.logoUrl} alt={`${letterhead.fpcName || 'FPC'} logo`} />
          ) : (
            letterhead.initials
          )}
        </div>
        <div className="a4-letterhead-text">
          <p className="a4-fpc-name">{letterhead.fpcName}</p>
          {letterhead.addressLines.map((line) => (
            <p className="a4-letterhead-line" key={line}>
              {line}
            </p>
          ))}
          {letterhead.contactLine && <p className="a4-letterhead-line">{letterhead.contactLine}</p>}
        </div>
        <div className="a4-photo">
          {model.photoUrl ? (
            <img src={model.photoUrl} alt={`${letterhead.fpcName || 'Farmer'} photograph`} />
          ) : (
            <span className="a4-photo-caption">Photograph</span>
          )}
        </div>
      </header>

      <h1 className="a4-title">
        {model.titleLines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </h1>
      <p className="a4-instructions">
        {model.instructionLines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>

      {model.sections.map((section) =>
        section.kind === 'fields' ? (
          <FieldsSection key={section.number} section={section} />
        ) : (
          <TableSection key={section.number} section={section} />
        ),
      )}

      <section className="a4-section">
        <h2 className="a4-section-title">8. Declaration and verification</h2>
        <p className="a4-declaration">{DOCUMENT_DECLARATION_TEXT}</p>
        <p className="a4-consent">
          <strong>{model.consentLine}</strong>
        </p>
      </section>

      <div className="a4-signatures">
        <div className="a4-signature">
          <span className="a4-signature-value">{signatures.farmer || '\u00A0'}</span>
          <span className="a4-signature-caption">Farmer&apos;s Signature / Thumb Impression</span>
        </div>
        <div className="a4-signature">
          <span className="a4-signature-value">{signatures.fieldStaff || '\u00A0'}</span>
          <span className="a4-signature-caption">Field Staff Name and Signature</span>
        </div>
        <div className="a4-signature">
          <span className="a4-signature-value">{signatures.authorisedRepresentative || '\u00A0'}</span>
          <span className="a4-signature-caption">
            Authorized FPC Representative&apos;s Name and Signature
          </span>
        </div>
      </div>

      <table className="a4-table a4-closing">
        <tbody>
          <tr className="a4-table-row">
            <th className="a4-cell-label" scope="row">
              Date
            </th>
            <td className="a4-cell-value">{closing.date || '\u00A0'}</td>
            <th className="a4-cell-label" scope="row">
              Place
            </th>
            <td className="a4-cell-value">{closing.place || '\u00A0'}</td>
            <th className="a4-cell-label" scope="row">
              Verification Status
            </th>
            <td className="a4-cell-value">{closing.verificationStatus || '\u00A0'}</td>
            <th className="a4-cell-label a4-seal-cell" scope="row">
              FPC Seal
            </th>
          </tr>
          <tr className="a4-table-row">
            <th className="a4-cell-label" scope="row">
              Sl No.
            </th>
            <td className="a4-cell-value">{closing.serialNumber || '\u00A0'}</td>
            <th className="a4-cell-label" scope="row">
              Assigned FPC
            </th>
            <td className="a4-cell-value" colSpan={4}>
              {closing.assignedFpc || '\u00A0'}
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
};

export default FarmerRegistrationDocument;
