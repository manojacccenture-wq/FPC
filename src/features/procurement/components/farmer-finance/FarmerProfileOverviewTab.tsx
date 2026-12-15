import {
  Alert,
  Card,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { FarmerDetailDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import { useFarmerPhoto } from '../../../farmers/hooks/useFarmerPhoto';
import type { FarmerBankAccountSummaryDto } from '../../types/procurement.types';

export interface FarmerProfileOverviewTabProps {
  farmer: FarmerDetailDto;
  bankAccounts: ReadonlyArray<FarmerBankAccountSummaryDto>;
}

interface DetailFieldProps {
  label: string;
  value?: string | number | null;
}

function DetailField({ label, value }: DetailFieldProps) {
  const display =
    value === undefined || value === null || String(value).trim() === ''
      ? '—'
      : String(value);
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-secondary">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-primary break-words">{display}</p>
    </div>
  );
}

interface CropRow {
  id: string;
  crop: string;
  season: string;
  areaAcres: string;
  yieldQtl: string;
}

interface LivestockRow {
  id: string;
  livestock: string;
  count: string;
  purpose: string;
}

const cropColumns: TableColumn<CropRow>[] = [
  { id: 'crop', header: 'Crop', tone: 'strong', cell: (r) => r.crop },
  { id: 'season', header: 'Season', tone: 'secondary', cell: (r) => r.season },
  { id: 'area', header: 'Area (ac)', align: 'right', tone: 'secondary', cell: (r) => r.areaAcres },
  { id: 'yield', header: 'Yield (qtl)', align: 'right', tone: 'secondary', cell: (r) => r.yieldQtl },
];

const livestockColumns: TableColumn<LivestockRow>[] = [
  { id: 'livestock', header: 'Livestock', tone: 'strong', cell: (r) => r.livestock },
  { id: 'count', header: 'Number', align: 'right', tone: 'secondary', cell: (r) => r.count },
  { id: 'purpose', header: 'Purpose', tone: 'secondary', cell: (r) => r.purpose },
];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function FarmerProfileOverviewTab({
  farmer,
  bankAccounts,
}: FarmerProfileOverviewTabProps) {
  const { photoUrl } = useFarmerPhoto(farmer.id);
  const primaryBank = bankAccounts.find((b) => b.isPrimary) ?? bankAccounts[0] ?? null;

  const locationLine = [farmer.village, farmer.gramPanchayat, farmer.blockName, farmer.district]
    .filter(Boolean)
    .join(' · ');

  const isApproved = farmer.status === 'Approved';
  const hasSurvey = Boolean(farmer.initialBaselineSurveyId);
  const cropRows: CropRow[] = [];
  const livestockRows: LivestockRow[] = [];

  return (
    <div className="space-y-4">
      {/* Hero identity card */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-2xl font-bold text-primary">{farmer.fullName}</h2>
          <p className="text-xs font-medium text-secondary">
            {farmer.memberCode} · Farmer registration · {farmer.status}
          </p>
          {locationLine && <p className="text-xs text-secondary">{locationLine}</p>}
        </div>

        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-default bg-brand-soft flex items-center justify-center text-xl font-bold text-brand">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={`${farmer.fullName} portrait`}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{getInitials(farmer.fullName) || 'F'}</span>
          )}
        </div>
      </Card>

      {/* Pending review notice (only when not approved) */}
      {!isApproved && (
        <Alert tone="warning" variant="bordered">
          <p className="text-xs font-semibold">Registration status: {farmer.status}</p>
          <p className="mt-0.5 text-xs">
            Identity, bank account and survey details must be verified before approval.
          </p>
        </Alert>
      )}

      {/* 3 metric accent cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-b-2 border-b-brand p-4">
          <p className="text-xs text-secondary">Total landholding</p>
          <p className="mt-1 text-xl font-bold text-primary tabular-nums">
            {farmer.totalLandAcres.toFixed(2)} acres
          </p>
          <p className="mt-1 text-[11px] text-secondary">
            Registered landholding · {farmer.shareCount} share(s)
          </p>
        </Card>

        <Card className="border-b-2 border-b-brand p-4">
          <p className="text-xs text-secondary">Crop records</p>
          <p className="mt-1 text-xl font-bold text-primary tabular-nums">
            {cropRows.length} crops
          </p>
          <p className="mt-1 text-[11px] text-secondary">
            {hasSurvey ? 'Linked to baseline survey' : 'No baseline survey recorded'}
          </p>
        </Card>

        <Card className="border-b-2 border-b-brand p-4">
          <p className="text-xs text-secondary">Livestock</p>
          <p className="mt-1 text-xl font-bold text-primary tabular-nums">
            {livestockRows.length} animals
          </p>
          <p className="mt-1 text-[11px] text-secondary">
            {hasSurvey ? 'Linked to baseline survey' : 'Recorded during survey'}
          </p>
        </Card>
      </div>

      {/* Personal & family details + Address & location */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="text-sm font-bold text-primary">Personal &amp; family details</h3>
          <p className="mt-0.5 text-[11px] text-secondary">
            Farmer identity and contact information
          </p>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
            <DetailField label="Farmer name" value={farmer.fullName} />
            <DetailField label="Father / spouse name" value={farmer.fatherOrSpouseName} />
            <DetailField label="Gender" value={farmer.gender} />
            <DetailField label="Date of birth" value={formatDate(farmer.dateOfBirth)} />
            <DetailField label="Social category" value={farmer.socialCategory} />
            <DetailField label="Farmer type" value={farmer.typeOfFarmer} />
            <DetailField label="Mobile number" value={farmer.maskedMobileNumber} />
            <DetailField label="Aadhaar number" value={farmer.maskedAadhaar} />
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-primary">Address &amp; location</h3>
          <p className="mt-0.5 text-[11px] text-secondary">
            Registered geographical details
          </p>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
            <DetailField label="State" value={farmer.state} />
            <DetailField label="District" value={farmer.district} />
            <DetailField label="Unit" value={farmer.unitName} />
            <DetailField label="Block" value={farmer.blockName} />
            <DetailField label="Gram Panchayat" value={farmer.gramPanchayat} />
            <DetailField label="Village" value={farmer.village} />
            <DetailField label="PIN code" value={farmer.pinCode} />
            <DetailField label="Postal address" value={farmer.postalAddress} />
          </div>
        </Card>
      </div>

      {/* Landholding & irrigation */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-primary">Landholding &amp; irrigation</h3>
        <p className="mt-0.5 text-[11px] text-secondary">
          {farmer.totalLandAcres.toFixed(2)} acres total registered landholding
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <DetailField label="Total area" value={`${farmer.totalLandAcres.toFixed(2)} acres`} />
          <DetailField label="Land ownership" value={hasSurvey ? 'See baseline survey' : '—'} />
          <DetailField label="Survey reference" value={farmer.initialBaselineSurveyId ? 'Recorded' : 'Not recorded'} />
        </div>
      </Card>

      {/* Crop details + Livestock details */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <div>
            <h3 className="text-sm font-bold text-primary">Crop details</h3>
            <p className="mt-0.5 text-[11px] text-secondary">
              Seasonal crops from baseline survey
            </p>
          </div>
          <Table
            ariaLabel="Farmer crop details"
            data={cropRows}
            columns={cropColumns}
            getRowKey={(r) => r.id}
            emptyState={
              <p className="text-xs text-secondary">
                No crop records captured in the farmer survey yet.
              </p>
            }
          />
        </Card>

        <Card className="space-y-3 p-5">
          <div>
            <h3 className="text-sm font-bold text-primary">Livestock details</h3>
            <p className="mt-0.5 text-[11px] text-secondary">
              Animals recorded during survey
            </p>
          </div>
          <Table
            ariaLabel="Farmer livestock details"
            data={livestockRows}
            columns={livestockColumns}
            getRowKey={(r) => r.id}
            emptyState={
              <p className="text-xs text-secondary">
                No livestock records captured in the farmer survey yet.
              </p>
            }
          />
        </Card>
      </div>

      {/* Farming & livelihood activities */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-primary">Farming &amp; livelihood activities</h3>
        <p className="mt-0.5 text-[11px] text-secondary">
          Details captured from the farmer baseline survey
        </p>
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
          <DetailField label="Primary occupation" value={farmer.occupation} />
          <DetailField label="Shares subscribed" value={farmer.shareCount} />
          <DetailField label="Active status" value={farmer.isActive ? 'Active' : 'Inactive'} />
        </div>
      </Card>

      {/* Bank & KYC */}
      <Card className="space-y-4 p-5">
        <div>
          <h3 className="text-sm font-bold text-primary">Bank &amp; KYC</h3>
          <p className="mt-0.5 text-[11px] text-secondary">
            Sensitive account numbers are masked by default
          </p>
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
          <DetailField label="Bank name" value={primaryBank?.bankName} />
          <DetailField label="Branch name" value={primaryBank?.branchName} />
          <DetailField label="Account type" value={primaryBank?.accountType} />
          <DetailField label="Account holder" value={primaryBank?.accountHolderName} />
          <DetailField label="Account number" value={primaryBank?.maskedAccountNumber} />
          <DetailField label="IFSC code" value={primaryBank?.ifscCode} />
        </div>

        {!isApproved && (
          <Alert tone="warning" variant="bordered">
            <p className="text-xs font-semibold">KYC pending verification</p>
            <p className="mt-0.5 text-xs">
              Aadhaar, bank account ownership and consent must be verified before approval.
            </p>
          </Alert>
        )}
      </Card>

      {/* Registration & verification */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-primary">Registration &amp; verification</h3>
        <p className="mt-0.5 text-[11px] text-secondary">
          Record code: {farmer.memberCode}
        </p>
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
          <DetailField
            label="Submission date"
            value={`${formatDate(farmer.createdAtUtc)} · ${farmer.status}`}
          />
          <DetailField
            label="Declaration & consent"
            value={farmer.consentAccepted ? `Accepted (${formatDate(farmer.consentCapturedAtUtc)})` : 'Pending'}
          />
          <DetailField
            label="Verification status"
            value={farmer.approvedAtUtc ? `Approved (${formatDate(farmer.approvedAtUtc)})` : 'Pending review'}
          />
        </div>
      </Card>
    </div>
  );
}
