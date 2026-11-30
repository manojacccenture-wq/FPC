import React from 'react';
import { CheckCircle2, Link2, Search, Unlink, UserCheck } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Alert } from '../Alert';
import { Badge } from '../Badge';
import { Button } from '../Button';

export interface IdentityLookupMatch {
  personId: string;
  fullName: string;
  maskedAadhaar?: string;
  phoneNumber?: string;
  village?: string;
  farmerCode?: string;
  shareholderCode?: string;
  isFarmer?: boolean;
  isShareholder?: boolean;
}

export type IdentityLookupStatus = 'idle' | 'searching' | 'no_match' | 'matched' | 'linked' | 'error';

export interface IdentityLookupBannerProps {
  status: IdentityLookupStatus;
  matches?: readonly IdentityLookupMatch[];
  linkedPerson?: IdentityLookupMatch | null;
  onSelectMatch?: (match: IdentityLookupMatch) => void;
  onUnlink?: () => void;
  onRetry?: () => void;
  noMatchMessage?: string;
  errorMessage?: string;
  readOnly?: boolean;
  className?: string;
}

/**
 * Displays live FPC-scoped identity lookup results across Farmer and Shareholder wizards,
 * enabling deterministic person reuse (`Link`) without duplicating Aadhaar/person records.
 */
export const IdentityLookupBanner: React.FC<IdentityLookupBannerProps> = ({
  status,
  matches = [],
  linkedPerson,
  onSelectMatch,
  onUnlink,
  onRetry,
  noMatchMessage = 'Identity check complete · No existing member matched. You can register a new member.',
  errorMessage = 'Unable to verify existing member identity right now.',
  readOnly = false,
  className,
}) => {
  if (status === 'idle') {
    return null;
  }

  if (status === 'searching') {
    return (
      <Alert
        tone="info"
        variant="soft"
        size="sm"
        icon={<Search className="w-4 h-4 animate-pulse" />}
        className={className}
      >
        Checking existing member identities in this FPC...
      </Alert>
    );
  }

  if (status === 'no_match') {
    return (
      <Alert
        tone="success"
        variant="soft"
        size="sm"
        icon={<CheckCircle2 className="w-4 h-4 text-emerald-700" />}
        className={cn('border-emerald-200/80', className)}
      >
        {noMatchMessage}
      </Alert>
    );
  }

  if (status === 'error') {
    return (
      <Alert tone="warning" variant="soft" size="sm" className={className}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{errorMessage}</span>
          {onRetry && (
            <Button type="button" variant="outline" size="xs" onClick={onRetry}>
              Retry Lookup
            </Button>
          )}
        </div>
      </Alert>
    );
  }

  if (status === 'linked' && linkedPerson) {
    return (
      <Alert
        tone="info"
        variant="bordered"
        size="sm"
        icon={<UserCheck className="w-4 h-4 text-brand" />}
        className={className}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-primary">
              Linked to existing FPC member: {linkedPerson.fullName}
            </p>
            <p className="text-xs text-secondary">
              {[
                linkedPerson.farmerCode ? `Farmer ID: ${linkedPerson.farmerCode}` : null,
                linkedPerson.shareholderCode ? `Shareholder ID: ${linkedPerson.shareholderCode}` : null,
                linkedPerson.maskedAadhaar ? `Aadhaar: ${linkedPerson.maskedAadhaar}` : null,
                linkedPerson.village,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          {!readOnly && onUnlink && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onUnlink}
              leadingIcon={<Unlink className="w-3.5 h-3.5" />}
            >
              Unlink
            </Button>
          )}
        </div>
      </Alert>
    );
  }

  if (status === 'matched' && matches.length > 0) {
    return (
      <div
        role="region"
        aria-label="Matching FPC members found"
        className={cn(
          'rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3',
          className
        )}
      >
        <p className="text-xs font-semibold text-amber-950">
          Matching member record{matches.length > 1 ? 's' : ''} found in this FPC — link an existing person instead of creating a duplicate:
        </p>

        <div className="space-y-2">
          {matches.map((match) => (
            <div
              key={match.personId}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-primary">{match.fullName}</span>
                  {match.isFarmer && (
                    <Badge variant="success" size="sm">
                      Farmer{match.farmerCode ? ` · ${match.farmerCode}` : ''}
                    </Badge>
                  )}
                  {match.isShareholder && (
                    <Badge variant="brand" size="sm">
                      Shareholder{match.shareholderCode ? ` · ${match.shareholderCode}` : ''}
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-secondary truncate">
                  {[
                    match.maskedAadhaar ? `Aadhaar: ${match.maskedAadhaar}` : null,
                    match.phoneNumber ? `Mobile: ${match.phoneNumber}` : null,
                    match.village ? `Village: ${match.village}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              {!readOnly && onSelectMatch && (
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={() => onSelectMatch(match)}
                  leadingIcon={<Link2 className="w-3.5 h-3.5" />}
                >
                  Link Member
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
