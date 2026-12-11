import React from 'react';
import { Link2, X } from 'lucide-react';
import { Badge, Button, Card, Input } from '../../../shared/components';
import type { BusinessPartnerRoleType, PartnerLookupDto } from '../types/businessPartner.types';

interface PartnerExistingLookupBannerProps {
  targetRole: BusinessPartnerRoleType;
  searchValue: string;
  onSearchChange: (val: string) => void;
  matches: PartnerLookupDto[];
  selectedPartner: PartnerLookupDto | null;
  onSelectPartner: (partner: PartnerLookupDto) => void;
  onClearSelection: () => void;
}

export const PartnerExistingLookupBanner: React.FC<PartnerExistingLookupBannerProps> = ({
  targetRole,
  searchValue,
  onSearchChange,
  matches,
  selectedPartner,
  onSelectPartner,
  onClearSelection,
}) => {
  const roleLabel = targetRole === 'BUYER' ? 'Buyer' : 'Supplier';

  if (selectedPartner) {
    return (
      <Card className="p-4 bg-emerald-50/70 border border-emerald-200 space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Link2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Linking existing Business Partner: {selectedPartner.businessName} (
                {selectedPartner.partnerCode})
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                GSTIN: {selectedPartner.gstin} • PAN: {selectedPartner.pan} • {selectedPartner.district},{' '}
                {selectedPartner.state} • Bank: {selectedPartner.maskedPrimaryBankAccount || '—'}
              </p>
              <p className="text-xs text-emerald-700 mt-1">
                Common identity, address, and bank details will be shared automatically without duplicating the company record.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClearSelection}
            className="gap-1 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Unlink
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4 bg-slate-50/80 border border-slate-200/80 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-800">
            Already registered as a partner?
          </p>
          <p className="text-xs text-slate-500">
            Search by business name, GSTIN, or PAN to assign the {roleLabel} role to an existing organization.
          </p>
        </div>
      </div>

      <Input
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search existing partner by name, GSTIN, or PAN..."
      />

      {searchValue.trim().length >= 2 && matches.length > 0 && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white max-h-48 overflow-y-auto">
          {matches.map((match) => {
            const alreadyHasRole = match.roles.includes(targetRole);
            return (
              <div
                key={match.businessPartnerId}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 truncate">
                      {match.businessName}
                    </span>
                    <Badge variant="neutral" size="sm">
                      {match.partnerCode}
                    </Badge>
                    {match.roles.map((r) => (
                      <Badge key={r} variant="brand" size="sm">
                        {r}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    GSTIN: {match.gstin} • {match.district}, {match.state}
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant={alreadyHasRole ? 'outline' : 'primary'}
                  disabled={alreadyHasRole}
                  onClick={() => onSelectPartner(match)}
                >
                  {alreadyHasRole ? `Already ${roleLabel}` : `Link as ${roleLabel}`}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
