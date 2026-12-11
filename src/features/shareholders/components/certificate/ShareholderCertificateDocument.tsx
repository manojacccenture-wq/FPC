import type { FC } from 'react';
import type { ShareholderCertificateDto } from '../../api/shareholdersApi';
import { formatFaceValueInHindiWords } from '../../utils/hindiNumberWords';

export interface ShareholderCertificateDocumentProps {
  certificate: ShareholderCertificateDto;
  logoUrl?: string | null;
}

/**
 * Pale-cream silhouette tile of a farmer ploughing with two bullocks, repeated
 * along all four crimson borders to reproduce the physical Share Certificate frame.
 */
const HORIZONTAL_MOTIF_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 34" width="110" height="34">
    <g fill="#f3e5d8" opacity="0.92">
      <!-- Trailing farmer & plough -->
      <circle cx="15" cy="9" r="2.2"/>
      <path d="M13 12c2.5 0 4.5 1.8 4.8 4.4l.8 4.6h-2.1l-.8-4.1-1.3 4.1-.4 5.5h-1.8l.4-5.9 1-3.8c-1.1.5-2.1 1.4-2.8 2.6l-1.5-.9c1-1.8 2.3-3.4 3.7-4.5z"/>
      <path d="M18 16l10 7.2 6.5 1.3-.4 1.6-7.1-1.4-9.8-7z"/>
      <path d="M27 23.2l3.8 4.8h-2.1l-3-3.9z"/>
      <!-- Yoke beam -->
      <path d="M33 21.8l23-5.2.4 1.5-23 5.2z"/>
      <!-- Two bullocks -->
      <ellipse cx="64" cy="18.5" rx="9.5" ry="5.2"/>
      <path d="M72 15.5c2.2-1.8 4.8-1.6 6.2.4.7 1 .8 2.3.1 3.3l-3.2 1.2-3.1-4.9z"/>
      <path d="M75 13.8c1-1.8 2.6-2.4 4-1.8-.9 1-1.7 1.9-2.7 2.5z"/>
      <path d="M57 23v5.8h1.8V23zm4.8 0v5.8h1.8V23zm6.6 0v5.8h1.8V23zm3.6 0v5.8h1.8V23z"/>
      <path d="M55 17.5c-2.2 1.2-3.2 3.5-2.8 6l1.3-.3c-.3-1.8.3-3.4 1.8-4.4z"/>
      <!-- Small decorative leaf cluster -->
      <circle cx="96" cy="17" r="1.4"/>
      <ellipse cx="92" cy="17" rx="2.2" ry="1.1"/>
      <ellipse cx="100" cy="17" rx="2.2" ry="1.1"/>
      <ellipse cx="96" cy="13.2" rx="1.1" ry="2.2"/>
      <ellipse cx="96" cy="20.8" rx="1.1" ry="2.2"/>
    </g>
  </svg>`
);

const VERTICAL_MOTIF_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 110" width="34" height="110">
    <g fill="#f3e5d8" opacity="0.92" transform="translate(34,0) rotate(90)">
      <circle cx="15" cy="9" r="2.2"/>
      <path d="M13 12c2.5 0 4.5 1.8 4.8 4.4l.8 4.6h-2.1l-.8-4.1-1.3 4.1-.4 5.5h-1.8l.4-5.9 1-3.8c-1.1.5-2.1 1.4-2.8 2.6l-1.5-.9c1-1.8 2.3-3.4 3.7-4.5z"/>
      <path d="M18 16l10 7.2 6.5 1.3-.4 1.6-7.1-1.4-9.8-7z"/>
      <path d="M27 23.2l3.8 4.8h-2.1l-3-3.9z"/>
      <path d="M33 21.8l23-5.2.4 1.5-23 5.2z"/>
      <ellipse cx="64" cy="18.5" rx="9.5" ry="5.2"/>
      <path d="M72 15.5c2.2-1.8 4.8-1.6 6.2.4.7 1 .8 2.3.1 3.3l-3.2 1.2-3.1-4.9z"/>
      <path d="M75 13.8c1-1.8 2.6-2.4 4-1.8-.9 1-1.7 1.9-2.7 2.5z"/>
      <path d="M57 23v5.8h1.8V23zm4.8 0v5.8h1.8V23zm6.6 0v5.8h1.8V23zm3.6 0v5.8h1.8V23z"/>
      <path d="M55 17.5c-2.2 1.2-3.2 3.5-2.8 6l1.3-.3c-.3-1.8.3-3.4 1.8-4.4z"/>
      <circle cx="96" cy="17" r="1.4"/>
      <ellipse cx="92" cy="17" rx="2.2" ry="1.1"/>
      <ellipse cx="100" cy="17" rx="2.2" ry="1.1"/>
      <ellipse cx="96" cy="13.2" rx="1.1" ry="2.2"/>
      <ellipse cx="96" cy="20.8" rx="1.1" ry="2.2"/>
    </g>
  </svg>`
);

const CORNER_FLORAL = (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <g fill="#f3e5d8" opacity="0.92">
      <circle cx="12" cy="12" r="2.4" />
      <ellipse cx="12" cy="5.5" rx="2.1" ry="4" />
      <ellipse cx="12" cy="18.5" rx="2.1" ry="4" />
      <ellipse cx="5.5" cy="12" rx="4" ry="2.1" />
      <ellipse cx="18.5" cy="12" rx="4" ry="2.1" />
    </g>
  </svg>
);

const formatDateDdMmYyyy = (value?: string | null): string => {
  if (!value) return '—';
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${parsed.getFullYear()}`;
};

const extractIssueDateParts = (value?: string | null): { day: string; month: string; year: string } => {
  if (!value) {
    return { day: '', month: '', year: '' };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { day: '', month: '', year: '' };
  }
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const parts = formatter.formatToParts(parsed);
  return {
    day: parts.find((p) => p.type === 'day')?.value ?? '',
    month: parts.find((p) => p.type === 'month')?.value ?? '',
    year: parts.find((p) => p.type === 'year')?.value ?? '',
  };
};

const formatCapitalAmount = (amount: number): string => {
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount);
  if (Math.abs(amount - rounded) < 0.005) {
    return `${rounded}/-`;
  }
  return `${amount.toFixed(2)}/-`;
};

const buildInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/**
 * Exact A4 Landscape Share Certificate reproducing the official reference layout.
 *
 * - Registered Folio Number & Share Certificate Number remain blank for physical entry.
 * - CEO, Chairperson, and Director signature/stamp areas remain blank for physical execution.
 * - FPC Company Name displays the English name stored in the database.
 */
export const ShareholderCertificateDocument: FC<ShareholderCertificateDocumentProps> = ({
  certificate,
  logoUrl,
}) => {
  const horizUrl = `url("data:image/svg+xml,${HORIZONTAL_MOTIF_SVG}")`;
  const vertUrl = `url("data:image/svg+xml,${VERTICAL_MOTIF_SVG}")`;

  const issueDate = extractIssueDateParts(certificate.issuedDateUtc);
  const faceValueNumeric = Number(certificate.faceValuePerShare ?? 0).toFixed(2);
  const faceValueHindi = formatFaceValueInHindiWords(Number(certificate.faceValuePerShare ?? 0));
  const memberCountText = String(certificate.memberCount || 1).padStart(2, '0');
  const villageText = certificate.village?.trim() || '';
  const panchayatText = certificate.gramPanchayat?.trim() || '';
  const blockText = certificate.blockName?.trim() || '';
  const districtText = certificate.district?.trim() || '';
  const stateText = certificate.state?.trim() || '';
  const registerNoText = certificate.shareholderCode?.trim() || '';

  return (
    <article className="share-cert-sheet" aria-label="Share Certificate">
      {/* Decorative crimson agricultural border strips & corners */}
      <div
        className="share-cert-border-strip share-cert-border-top"
        style={{ backgroundImage: horizUrl }}
        aria-hidden="true"
      />
      <div
        className="share-cert-border-strip share-cert-border-bottom"
        style={{ backgroundImage: horizUrl }}
        aria-hidden="true"
      />
      <div
        className="share-cert-border-strip share-cert-border-left"
        style={{ backgroundImage: vertUrl }}
        aria-hidden="true"
      />
      <div
        className="share-cert-border-strip share-cert-border-right"
        style={{ backgroundImage: vertUrl }}
        aria-hidden="true"
      />
      <div className="share-cert-corner share-cert-corner-tl">{CORNER_FLORAL}</div>
      <div className="share-cert-corner share-cert-corner-tr">{CORNER_FLORAL}</div>
      <div className="share-cert-corner share-cert-corner-bl">{CORNER_FLORAL}</div>
      <div className="share-cert-corner share-cert-corner-br">{CORNER_FLORAL}</div>

      <div className="share-cert-inner">
        <div>
          {/* Top metadata & center FPC logo */}
          <div className="share-cert-top-row">
            <div className="share-cert-meta-left">
              <div>CIN:{certificate.fpcCin || '—'}</div>
              <div>Date of Incorporation-{formatDateDdMmYyyy(certificate.fpcRegistrationDate)}</div>
            </div>

            <div className="share-cert-logo-wrap">
              {logoUrl ? (
                <img src={logoUrl} alt={`${certificate.fpcName} logo`} />
              ) : (
                <span className="share-cert-logo-initials">{buildInitials(certificate.fpcName)}</span>
              )}
            </div>

            <div className="share-cert-meta-right">
              <div>PAN-{certificate.fpcPan || '—'}</div>
              <div>TAN-{certificate.fpcTan || '—'}</div>
            </div>
          </div>

          {/* English FPC Name */}
          <h1 className="share-cert-company-name">{certificate.fpcName}</h1>

          {/* Hindi + English Title Box */}
          <div className="share-cert-title-row">
            <div className="share-cert-title-box">
              <span className="share-cert-title-hi">अंश पूंजी प्रमाण पत्र</span>
              <span className="share-cert-title-en">SHARE CERTIFICATE</span>
            </div>
          </div>

          {/* Blank Registered Folio Number & Share Certificate Number */}
          <div className="share-cert-number-row">
            <span className="share-cert-number-item">
              <span>निबंधित पन्ना सं०</span>
              <span className="share-cert-dotted-blank" data-testid="cert-folio-blank" />
            </span>
            <span className="share-cert-number-item">
              <span>अंश पूंजी प्रमाण पत्र सं०</span>
              <span className="share-cert-dotted-blank" data-testid="cert-number-blank" />
            </span>
          </div>

          {/* Introductory Hindi certification statement */}
          <p className="share-cert-intro">
            ये प्रमाणित किया जाता है कि जिस अंशधारी व्यक्ति/उत्पादक समूह का उल्लेख इस पत्र द्वारा किया जा रहा, वह कंपनी के निबंधित अंशधारक हैं जिसने
            <br />
            कंपनी के उद्देश्यों के अनुरूप कार्य एवं व्यवसाय में निवेश हेतु अंश पूंजी जमा किया है, जिसका उल्लेख निम्नलिखित रूप से है।
          </p>

          {/* Face value pill */}
          <div className="share-cert-pill-row">
            <span className="share-cert-pill">
              अंश पूंजी दर प्रति अंश रू. {faceValueNumeric}
              {faceValueHindi ? ` (${faceValueHindi})` : ''}
            </span>
          </div>

          {/* Shareholder & shareholding details */}
          <div className="share-cert-details">
            <div className="share-cert-line">
              <span className="share-cert-label">अंशधारी व्यक्ति/उत्पादक समूह का नाम</span>
              <span className="share-cert-fill" data-testid="cert-shareholder-name">
                {certificate.fullName}
              </span>
              <span className="share-cert-label">कुल सदस्य</span>
              <span className="share-cert-fill share-cert-fill-sm" data-testid="cert-member-count">
                {memberCountText}
              </span>
            </div>

            <div className="share-cert-line">
              <span className="share-cert-label">ग्राम/पंचायत</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-village">
                {villageText}
              </span>
              <span>/</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-panchayat">
                {panchayatText}
              </span>
              <span className="share-cert-label">ब्लॉक/जिला</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-block">
                {blockText}
              </span>
              <span>/</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-district">
                {districtText}
              </span>
              {stateText && <span className="share-cert-label">({stateText})</span>}
            </div>

            <div className="share-cert-line">
              <span className="share-cert-label">कुल जमा अंश राशि :</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-capital">
                {formatCapitalAmount(Number(certificate.totalShareCapital))}
              </span>
              <span className="share-cert-label">रुपये,</span>
              <span className="share-cert-label">कुल अंशों की संख्या :</span>
              <span className="share-cert-fill share-cert-fill-sm" data-testid="cert-shares">
                {certificate.totalShares}
              </span>
              <span className="share-cert-label">पंजी सं०</span>
              <span className="share-cert-fill share-cert-fill-sm" data-testid="cert-register-no">
                {registerNoText}
              </span>
            </div>

            <div className="share-cert-line">
              <span className="share-cert-label">में अंकित है।</span>
            </div>
          </div>

          {/* Issuance date & closing text */}
          <div className="share-cert-issuance">
            <div className="share-cert-issuance-line">
              <span className="share-cert-label">प्रमाणित करते हुए दिनांक</span>
              <span className="share-cert-fill share-cert-fill-sm" data-testid="cert-issue-day">
                {issueDate.day}
              </span>
              <span className="share-cert-label">माह</span>
              <span className="share-cert-fill share-cert-fill-md" data-testid="cert-issue-month">
                {issueDate.month}
              </span>
              <span className="share-cert-label">वर्ष</span>
              <span className="share-cert-fill share-cert-fill-sm" data-testid="cert-issue-year">
                {issueDate.year}
              </span>
              <span className="share-cert-label">को कम्पनी द्वारा अंश पूंजी प्रमाण पत्र</span>
            </div>
            <div className="share-cert-issuance-closing">
              जारी किया गया है जो अंशधारी के निवंश रकम का प्रमाण स्वरूप है।
            </div>
          </div>
        </div>

        {/* Blank physical signature & stamp footer */}
        <footer className="share-cert-signatures">
          <div className="share-cert-sig-left">CEO</div>
          <div className="share-cert-sig-center">CHAIRPERSON</div>
          <div className="share-cert-sig-right">DIRECTOR</div>
        </footer>
      </div>
    </article>
  );
};

export default ShareholderCertificateDocument;
