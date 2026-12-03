import React from 'react';
import { Pencil, Printer, Send, ShieldCheck } from 'lucide-react';
import { Alert, Badge, Button, Card, Checkbox, Input } from '../../../shared/components';
import { useGetPersonBankAccountsQuery } from '../../identity/api/identityApi';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import {
  FARMER_CONSENT_HELPER_TEXT,
  FARMER_CONSENT_LABEL,
  FARMER_CONSENT_REQUIRED_MESSAGE,
  type FarmerBankAccountRowValues,
} from '../schemas/farmerBankKyc.schema';
import type { FarmerDocumentLetterhead } from '../types/farmerRegistrationDocument.types';
import { buildFarmerRegistrationDocument } from '../services/farmerRegistrationDocumentMapper';
import { useFarmerPhoto } from '../hooks/useFarmerPhoto';
import { FarmerPhotoUpload } from './FarmerPhotoUpload';
import { FarmerRegistrationDocument } from './print/FarmerRegistrationDocument';
import { PrintPortal } from './print/PrintPortal';

/** Letterhead and record identifiers the printed A4 form needs. */
export interface FarmerDocumentMeta {
  letterhead: FarmerDocumentLetterhead;
  memberCode?: string | null;
  serialNo?: string | null;
  postalAddress?: string | null;
  statusLabel: string;
  staffName?: string | null;
}

export interface FarmerReviewIdentity {
  fullName: string;
  fatherOrSpouseName?: string;
  mobileNumber?: string;
  gender?: string;
  socialCategory?: string;
  maskedAadhaar: string;
  dateOfBirth?: string;
}

export interface FarmerReviewAddress {
  state?: string;
  district?: string;
  blockName?: string;
  gramPanchayat?: string;
  unitName?: string;
  village?: string;
  pinCode?: string;
}

export interface FarmerReviewStepProps {
  identity: FarmerReviewIdentity;
  address: FarmerReviewAddress;
  survey: SurveyFormValues;
  /** Farmer draft id: the photograph (uploaded here on Review & Submit) is stored against it. */
  farmerId?: string | null;
  personId: string | null;
  primaryBankAccountId: string | null;
  pendingAccounts: FarmerBankAccountRowValues[];
  /** The wizard's single consent value; only this screen can change it. */
  consentAccepted: boolean;
  onConsentChange: (accepted: boolean) => void;
  consentError?: string;
  consentReadOnly?: boolean;
  onEditStep: (step: number, section?: 'identity' | 'bank') => void;
  onPrint: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitLabel: string;
  isApproved?: boolean;
  amendmentReason?: string;
  onAmendmentReasonChange?: (reason: string) => void;
  amendmentError?: string;
  documentMeta: FarmerDocumentMeta;
}

const notCaptured = <span className="text-secondary">Not captured</span>;

const valueOrNotCaptured = (value?: string | null): React.ReactNode =>
  value && value.trim() ? value.trim() : notCaptured;

const maskAccountNumber = (digits: string): string => {
  const normalized = digits.replace(/\D/g, '');
  return normalized.length >= 4 ? `XXXX XXXX ${normalized.slice(-4)}` : 'XXXX XXXX XXXX';
};

const ReviewRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-secondary">{label}</dt>
    <dd className="text-sm text-primary break-words">{value}</dd>
  </div>
);

const ReviewSection: React.FC<{
  badge: string;
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}> = ({ badge, title, onEdit, children }) => (
  <Card className="p-4 sm:p-5 border border-neutral-200 space-y-3">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center font-bold text-xs shrink-0">
          {badge}
        </div>
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
      </div>
      <Button type="button" variant="secondary" size="xs" leadingIcon={<Pencil className="w-3.5 h-3.5" />} onClick={onEdit}>
        Edit
      </Button>
    </div>
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</dl>
  </Card>
);

/**
 * "Check before submitting" — every value comes from the wizard's own form
 * state (never from a re-fetched, possibly stale record), so what the user
 * reviews is exactly what will be submitted.
 */
export const FarmerReviewStep: React.FC<FarmerReviewStepProps> = ({
  identity,
  address,
  survey,
  farmerId,
  personId,
  primaryBankAccountId,
  pendingAccounts,
  consentAccepted,
  onConsentChange,
  consentError,
  consentReadOnly = false,
  onEditStep,
  onPrint,
  onSubmit,
  isSubmitting,
  submitLabel,
  isApproved = false,
  amendmentReason = '',
  onAmendmentReasonChange,
  amendmentError,
  documentMeta,
}) => {
  const { data: savedAccounts = [], isFetching: isLoadingAccounts } = useGetPersonBankAccountsQuery(
    personId ?? '',
    { skip: !personId }
  );

  // Optional portrait stored as a FARMER document; placeholder stays when absent.
  const { photoUrl } = useFarmerPhoto(farmerId);

  // Saved rows come from the API, pending rows from the wizard form. Saved rows
  // win, so the printed primary account always matches the persisted record.
  const documentAccounts = [
    ...savedAccounts.map((account) => ({
      id: account.id,
      bankName: account.bankName,
      branchName: account.branchName,
      accountType: account.accountType,
      accountHolderName: account.accountHolderName,
      maskedAccountNumber: account.maskedAccountNumber,
      ifscCode: account.ifscCode,
    })),
    ...pendingAccounts.map((account) => ({
      id: null,
      bankName: account.bankName,
      branchName: account.branchName,
      accountType: account.accountType,
      accountHolderName: account.accountHolderName,
      accountNumber: account.accountNumber,
      ifscCode: account.ifscCode,
    })),
  ];

  const documentModel = buildFarmerRegistrationDocument({
    letterhead: documentMeta.letterhead,
    photoUrl,
    identity: {
      memberCode: documentMeta.memberCode,
      serialNo: documentMeta.serialNo,
      fullName: identity.fullName,
      fatherOrSpouseName: identity.fatherOrSpouseName,
      gender: identity.gender,
      dateOfBirth: identity.dateOfBirth,
      socialCategory: identity.socialCategory,
      mobileNumber: identity.mobileNumber,
      maskedAadhaar: identity.maskedAadhaar,
      farmerType: survey.farmerType,
      village: address.village,
      postalAddress: documentMeta.postalAddress,
      statusLabel: documentMeta.statusLabel,
      consentAccepted,
    },
    survey,
    accounts: documentAccounts,
    primaryBankAccountId,
    staffName: documentMeta.staffName,
  });

  const crops = survey.crops.filter((row) => row.cropName.trim() !== '');
  const livestocks = survey.livestocks.filter((row) => row.animalType.trim() !== '');
  const alliedActivities = survey.alliedActivities.filter((row) => row.activityName.trim() !== '');
  const hasCropDetails = crops.length > 0;
  const hasLivestockDetails = livestocks.length > 0;
  const hasPlantation =
    survey.hasPlantation && Number(survey.plantation.plantationAcres) > 0;
  const hasAquaculture = survey.hasAquaculture && Number(survey.aquaculturePond.pondCount) > 0;

  return (
    <div className="space-y-6">
      <Card className="p-4 sm:p-5 border border-neutral-200 bg-emerald-50/30 space-y-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F4C36]" />
          <h3 className="text-sm font-semibold text-primary">Check before submitting</h3>
        </div>
        <p className="text-xs text-secondary">
          Review every section below. Editing a section returns to that step and keeps all entered values.
        </p>
      </Card>

      <ReviewSection badge="A" title="Identity" onEdit={() => onEditStep(1, 'identity')}>
        <ReviewRow label="Farmer name" value={valueOrNotCaptured(identity.fullName)} />
        <ReviewRow label="Gender" value={valueOrNotCaptured(identity.gender)} />
        <ReviewRow label="Category" value={valueOrNotCaptured(identity.socialCategory)} />
        <ReviewRow label="Aadhaar" value={<span className="font-mono">{valueOrNotCaptured(identity.maskedAadhaar)}</span>} />
        <ReviewRow label="Date of birth" value={valueOrNotCaptured(identity.dateOfBirth)} />
        <ReviewRow label="Mobile number" value={valueOrNotCaptured(identity.mobileNumber)} />
        <ReviewRow label="Father / spouse name" value={valueOrNotCaptured(identity.fatherOrSpouseName)} />
      </ReviewSection>

      <ReviewSection badge="B" title="Address" onEdit={() => onEditStep(2)}>
        <ReviewRow label="State" value={valueOrNotCaptured(address.state)} />
        <ReviewRow label="District" value={valueOrNotCaptured(address.district)} />
        <ReviewRow label="Block" value={valueOrNotCaptured(address.blockName)} />
        <ReviewRow label="Village" value={valueOrNotCaptured(address.village)} />
        <ReviewRow label="Gram panchayat" value={valueOrNotCaptured(address.gramPanchayat)} />
        <ReviewRow label="Unit" value={valueOrNotCaptured(address.unitName)} />
        <ReviewRow label="PIN code" value={valueOrNotCaptured(address.pinCode)} />
      </ReviewSection>

      <ReviewSection badge="C" title="Land & Survey" onEdit={() => onEditStep(2)}>
        <ReviewRow label="Total land (acres)" value={valueOrNotCaptured(survey.totalLandAcres)} />
        <ReviewRow label="Own land (acres)" value={valueOrNotCaptured(survey.landIrrigation.ownLandAcres)} />
        <ReviewRow label="Irrigated (acres)" value={valueOrNotCaptured(survey.landIrrigation.irrigatedAcres)} />
        <ReviewRow label="Rainfed (acres)" value={valueOrNotCaptured(survey.landIrrigation.rainfedAcres)} />
        {hasCropDetails ? (
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-secondary">Crops</dt>
            <dd className="text-sm text-primary space-y-0.5">
              {crops.map((row, index) => (
                <div key={`${row.cropName}-${index}`}>
                  {row.cropName}
                  {row.season ? ` · ${row.season}` : ''}
                  {row.areaAcres ? ` · ${row.areaAcres} acres` : ''}
                </div>
              ))}
            </dd>
          </div>
        ) : (
          <ReviewRow label="Crops" value={notCaptured} />
        )}
        {hasLivestockDetails && (
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-secondary">Livestock</dt>
            <dd className="text-sm text-primary space-y-0.5">
              {livestocks.map((row, index) => (
                <div key={`${row.animalType}-${index}`}>
                  {row.animalType}
                  {row.count ? ` · ${row.count}` : ''}
                  {row.purpose ? ` · ${row.purpose}` : ''}
                </div>
              ))}
            </dd>
          </div>
        )}
        <ReviewRow
          label="Plantation"
          value={
            hasPlantation
              ? `${survey.plantation.plantationAcres} acres${survey.plantation.primarySpecies ? ` · ${survey.plantation.primarySpecies}` : ''}`
              : notCaptured
          }
        />
        <ReviewRow
          label="Pond & fish farming"
          value={
            hasAquaculture
              ? `${survey.aquaculturePond.pondCount} pond(s)${survey.aquaculturePond.fishSpecies ? ` · ${survey.aquaculturePond.fishSpecies}` : ''}`
              : notCaptured
          }
        />
        {alliedActivities.length > 0 ? (
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-secondary">Allied activities</dt>
            <dd className="text-sm text-primary space-y-0.5">
              {alliedActivities.map((row, index) => (
                <div key={`${row.activityName}-${index}`}>
                  {row.activityName}
                  {row.involvementLevel ? ` · ${row.involvementLevel}` : ''}
                  {row.annualIncomeInr ? ` · ₹${row.annualIncomeInr}` : ''}
                </div>
              ))}
            </dd>
          </div>
        ) : (
          <ReviewRow label="Allied activities" value={notCaptured} />
        )}
        <ReviewRow
          label="Agroforestry Tree Species"
          value={valueOrNotCaptured(survey.agroforestry?.treeSpecies)}
        />
        <ReviewRow
          label="NTFP Collection Activities"
          value={valueOrNotCaptured(survey.agroforestry?.ntfpActivities)}
        />
        <ReviewRow
          label="Dairy Details"
          value={valueOrNotCaptured(survey.dairy?.dairyDetails)}
        />
        <ReviewRow
          label="Estimated Outputs (Litre / Day)"
          value={valueOrNotCaptured(survey.dairy?.estimatedDailyOutput)}
        />
      </ReviewSection>

      <ReviewSection badge="D" title="Bank & KYC" onEdit={() => onEditStep(1, 'bank')}>
        <div className="sm:col-span-2 space-y-2">
          {isLoadingAccounts && <p className="text-xs text-secondary">Loading bank accounts...</p>}
          {!isLoadingAccounts && savedAccounts.length === 0 && pendingAccounts.length === 0 && (
            <Alert tone="warning" variant="soft" size="sm">
              No bank account added yet.
            </Alert>
          )}
          {savedAccounts.map((account) => (
            <div key={account.id} className="rounded-lg border border-neutral-200 px-3 py-2 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-primary">{account.bankName}</span>
                <Badge variant={account.id === primaryBankAccountId ? 'success' : 'neutral'} size="sm">
                  {account.id === primaryBankAccountId ? 'Payments use this account' : 'Saved'}
                </Badge>
              </div>
              <p className="text-xs text-secondary">
                <span className="font-mono">{account.maskedAccountNumber}</span> · IFSC{' '}
                <span className="font-mono">{account.ifscCode}</span>
                {account.branchName ? ` · ${account.branchName}` : ''}
                {account.accountType ? ` · ${account.accountType}` : ''}
              </p>
            </div>
          ))}
          {pendingAccounts.map((account, index) => (
            <div key={`pending-${index}`} className="rounded-lg border border-dashed border-neutral-300 px-3 py-2 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-primary">{account.bankName}</span>
                <Badge variant="warning" size="sm">
                  Saved on continue
                </Badge>
              </div>
              <p className="text-xs text-secondary">
                <span className="font-mono">{maskAccountNumber(account.accountNumber)}</span> · IFSC{' '}
                <span className="font-mono">{account.ifscCode.toUpperCase()}</span>
                {account.branchName ? ` · ${account.branchName}` : ''} · Current
              </p>
            </div>
          ))}
        </div>
      </ReviewSection>

      {/* Optional portrait, stored as a FARMER document against the farmer draft id. */}
      <FarmerPhotoUpload key={farmerId ?? 'new'} farmerId={farmerId} readOnly={isApproved} />

      {isApproved && onAmendmentReasonChange && (
        <Card className="p-4 sm:p-5 border border-amber-200 bg-amber-50/40 space-y-2">
          <h3 className="text-sm font-semibold text-primary">Mandatory Amendment Reason</h3>
          <p className="text-xs text-secondary">
            This farmer record is already Approved. Changing details requires an audited reason (minimum 5 characters).
          </p>
          <Input
            id="farmer-amendment-reason"
            label="Amendment Reason *"
            required
            value={amendmentReason}
            onChange={(e) => onAmendmentReasonChange(e.target.value)}
            placeholder="Explain why this approved farmer record is being amended (minimum 5 chars)"
            error={amendmentError}
          />
        </Card>
      )}

      {/* The only consent capture in the whole registration flow. */}
      <Card className="p-4 sm:p-5 border border-neutral-200 space-y-2">
        <h3 className="text-sm font-semibold text-primary">Farmer declaration &amp; consent</h3>
        <Checkbox
          id="farmer-consent"
          label={FARMER_CONSENT_LABEL}
          checked={consentAccepted}
          disabled={consentReadOnly}
          error={consentError || false}
          onChange={(event) => onConsentChange(event.target.checked)}
        />
        <p className="text-xs text-secondary">{FARMER_CONSENT_HELPER_TEXT}</p>
        {consentError && (
          <p className="text-xs text-danger" role="alert">
            {consentError || FARMER_CONSENT_REQUIRED_MESSAGE}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3 no-print">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leadingIcon={<Printer className="w-4 h-4" />}
          onClick={onPrint}
        >
          Print / Save Acknowledgment
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leadingIcon={<Send className="w-4 h-4" />}
          isLoading={isSubmitting}
          loadingText="Submitting..."
          onClick={onSubmit}
        >
          {submitLabel}
        </Button>
      </div>

      {/* The exact A4 application form printed by the browser (never submits anything). */}
      <PrintPortal>
        <FarmerRegistrationDocument model={documentModel} />
      </PrintPortal>
    </div>
  );
};

export default FarmerReviewStep;
