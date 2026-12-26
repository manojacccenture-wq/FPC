import React, { useState } from 'react';
import { Button, Card } from '../../../shared/components';
import { hasAnyPermission } from '../../../shared/guards/permissions';
import { useAppSelector } from '../../../app/store/hooks';
import { useUpdateStoreQuarantineMutation } from '../api/storesApi';
import { formatStoreTypeLabel } from '../constants/storeOptions';
import type { StoreDetailsDto } from '../types/store.types';

interface StoreDetailsCardsProps {
  store: StoreDetailsDto;
}

const formatDisplayDate = (dateStr?: string | null) => {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const DetailField: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-slate-500">{label}</span>
    <span className="text-sm font-medium text-slate-900">{value || '—'}</span>
  </div>
);

export const StoreDetailsCards: React.FC<StoreDetailsCardsProps> = ({ store }) => {
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const canManageQuarantine =
    currentUser?.activeRoleCode !== 'TsfAdmin' &&
    hasAnyPermission(currentUser, ['store:manage_quarantine']);
  const [updateQuarantine, { isLoading: isUpdatingQuarantine }] =
    useUpdateStoreQuarantineMutation();
  const [quarantineError, setQuarantineError] = useState<string | null>(null);

  const formattedCapacity =
    store.capacityValue !== null && store.capacityValue !== undefined
      ? `${store.capacityValue} ${store.capacityUnit || 'metric tonnes'}`
      : '—';

  const handleToggleQuarantine = async () => {
    setQuarantineError(null);
    try {
      await updateQuarantine({
        id: store.id,
        isQuarantineLocation: !store.isQuarantineLocation,
        reason: store.isQuarantineLocation
          ? 'Removed quarantine designation from Store Details'
          : 'Designated as quarantine location from Store Details',
      }).unwrap();
    } catch (err) {
      const detail = (err as { data?: { detail?: string; message?: string } })?.data;
      setQuarantineError(
        detail?.detail || detail?.message || 'Unable to update quarantine designation.'
      );
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Identity</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-y-5 gap-x-6">
          <DetailField label="Store Name" value={store.storeName} />
          <DetailField label="Store Code" value={store.storeCode} />
          <DetailField label="Store Type" value={formatStoreTypeLabel(store.storeType)} />
          <DetailField label="Store Manager Name" value={store.managerName} />
          <DetailField label="Contact Number" value={store.contactNumber} />
          <DetailField label="Email Address" value={store.email} />
        </div>
      </Card>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Address</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-y-5 gap-x-6">
          <DetailField label="Store Address" value={store.addressLine} />
          <DetailField label="District" value={store.district} />
          <DetailField label="State" value={store.state} />
          <DetailField label="PIN Code" value={store.pinCode} />
        </div>
      </Card>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Land</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-y-5 gap-x-6">
          <DetailField label="Premises" value={store.premisesType || '—'} />
          <DetailField label="Store Capacity" value={formattedCapacity} />
          <DetailField label="Opening Date" value={formatDisplayDate(store.openingDate)} />
          <DetailField label="Store Status" value={store.status} />
          <DetailField
            label="Quarantine Location"
            value={
              <span className="inline-flex items-center gap-2">
                <span>{store.isQuarantineLocation ? 'Yes (Quarantine)' : 'No'}</span>
                {canManageQuarantine && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUpdatingQuarantine}
                    onClick={handleToggleQuarantine}
                  >
                    {store.isQuarantineLocation ? 'Remove' : 'Mark Quarantine'}
                  </Button>
                )}
              </span>
            }
          />
        </div>
        {quarantineError && (
          <p className="mt-3 text-xs text-red-600" role="alert">
            {quarantineError}
          </p>
        )}
      </Card>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Bank and KYC</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-y-5 gap-x-6">
          <DetailField label="Account Holder" value={store.bankAndKyc.accountHolder} />
          <DetailField label="Bank Name" value={store.bankAndKyc.bankName} />
          <DetailField label="Account Number" value={store.bankAndKyc.maskedAccountNumber} />
          <DetailField label="IFSC" value={store.bankAndKyc.ifscCode} />
          <DetailField label="Identity Number" value={store.bankAndKyc.maskedIdentityNumber} />
          <DetailField label="KYC Status" value={store.bankAndKyc.kycStatus} />
        </div>
      </Card>

      <p className="text-xs text-slate-500 px-1">
        Sensitive account and identity numbers are masked for privacy.
      </p>
    </div>
  );
};
