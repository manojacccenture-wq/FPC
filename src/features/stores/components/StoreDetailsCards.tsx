import React from 'react';
import { Card } from '../../../shared/components';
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
  const formattedCapacity =
    store.capacityValue !== null && store.capacityValue !== undefined
      ? `${store.capacityValue} ${store.capacityUnit || 'metric tonnes'}`
      : '—';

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
        </div>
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
