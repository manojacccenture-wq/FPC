import type { OnboardRecordDto } from '../../../../../features/onboarding/api/fpcInvitationApi';
import type { BadgeVariant } from '../../../../../shared/components';
import { quoteCsvCell } from '../../../../../shared/utils/csv';
import { formatDateTimeLocal } from '../../../../../shared/utils/date';
import type { FpcStatus } from '../components/FpcStatusBadge';
import { calculateRegistrationProgress } from './registrationProgress';

export type OnboardStatusFilter = 'All' | 'Active' | 'Onboarding';

export const ONBOARD_STATUS_FILTERS: readonly OnboardStatusFilter[] = [
  'All',
  'Active',
  'Onboarding',
];

export interface FpcRecord {
  id: string;
  recordType: 'fpc' | 'invitation';
  fpcId?: string;
  invitationId?: string;
  token?: string;
  cin?: string;
  name: string;
  location: string;
  createdAtUtc: string;
  farmers: number;
  shareholders: string | number;
  status: FpcStatus;
  statusLabel: string;
  badgeVariant?: BadgeVariant;
  progressPercentage: number;
}

/**
 * Maps a backend unified onboarding DTO row into the table `FpcRecord` view model
 * enriched with registration progress percentage and badge styling.
 */
export function mapOnboardDtoToFpcRecord(row: OnboardRecordDto): FpcRecord {
  const progress = calculateRegistrationProgress({
    status: row.status,
    isRegisteredFpc: row.recordType === 'fpc',
    token: row.token,
    invitationId: row.invitationId,
    companyName: row.name,
  });

  return {
    id: row.id,
    recordType: row.recordType as 'fpc' | 'invitation',
    fpcId: row.fpcId ?? undefined,
    invitationId: row.invitationId ?? undefined,
    token: row.token ?? undefined,
    cin: row.cin ?? undefined,
    name: row.name,
    location: row.location,
    createdAtUtc: row.createdAtUtc,
    farmers: row.farmers,
    shareholders: row.shareholders > 0 ? row.shareholders : '-',
    status: row.status as FpcStatus,
    statusLabel: row.statusLabel,
    badgeVariant: progress.badgeVariant,
    progressPercentage: progress.percentage,
  };
}

/**
 * Resolves a relative or absolute invitation registration URL against the current origin.
 */
export function resolveRegistrationUrl(link: string | null): string {
  if (!link) return '';
  if (link.startsWith('http://') || link.startsWith('https://')) {
    return link;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const cleanPath = link.startsWith('/') ? link : `/${link}`;
  return `${origin}${cleanPath}`;
}

/**
 * Extracts the invitation `token` query parameter from a generated registration link, if valid.
 */
export function extractTokenFromRegistrationUrl(registrationUrl: string | undefined | null): string | null {
  if (!registrationUrl) return null;
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const urlObj = new URL(registrationUrl, base);
    return urlObj.searchParams.get('token');
  } catch {
    return null;
  }
}

/**
 * Builds the CSV string exported by the FPC onboarding records download action.
 */
export function buildOnboardRecordsCsv(items: readonly OnboardRecordDto[]): string {
  const headers = ['ID', 'Type', 'Name', 'Location', 'Farmers', 'Shareholders', 'Created At', 'Status'];
  const rows = items.map((r) =>
    [
      quoteCsvCell(r.id),
      quoteCsvCell(r.recordType),
      quoteCsvCell(r.name),
      quoteCsvCell(r.location),
      r.farmers,
      r.shareholders,
      quoteCsvCell(formatDateTimeLocal(r.createdAtUtc)),
      quoteCsvCell(r.statusLabel),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
