import React from 'react';
import { PrintPortal } from '../../farmers/components/print/PrintPortal';
import { formatStoreTypeLabel } from '../constants/storeOptions';
import type { StoreDetailsDto } from '../types/store.types';

interface StoreAcknowledgementDocumentProps {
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

export const StoreAcknowledgementDocument: React.FC<StoreAcknowledgementDocumentProps> = ({
  store,
}) => {
  const formattedCapacity =
    store.capacityValue !== null && store.capacityValue !== undefined
      ? `${store.capacityValue} ${store.capacityUnit || 'metric tonnes'}`
      : '—';

  return (
    <PrintPortal>
      <div className="print-document p-8 bg-white text-slate-900 font-sans text-sm space-y-6">
        <div className="border-b border-slate-300 pb-4 flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-800 font-semibold">
              {store.fpcName}
            </p>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              Store Registration Acknowledgement
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              {store.storeCode} • {formatStoreTypeLabel(store.storeType)} • {store.district},{' '}
              {store.state}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p>Status: {store.status}</p>
            <p>Registered: {formatDisplayDate(store.createdAtUtc)}</p>
          </div>
        </div>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-1">Identity</h2>
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Store Name</p>
              <p className="font-medium">{store.storeName}</p>
            </div>
            <div>
              <p className="text-slate-500">Store Code</p>
              <p className="font-medium">{store.storeCode}</p>
            </div>
            <div>
              <p className="text-slate-500">Store Type</p>
              <p className="font-medium">{formatStoreTypeLabel(store.storeType)}</p>
            </div>
            <div>
              <p className="text-slate-500">Store Manager Name</p>
              <p className="font-medium">{store.managerName}</p>
            </div>
            <div>
              <p className="text-slate-500">Contact Number</p>
              <p className="font-medium">{store.contactNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">Email Address</p>
              <p className="font-medium">{store.email}</p>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-1">Address</h2>
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Store Address</p>
              <p className="font-medium">{store.addressLine}</p>
            </div>
            <div>
              <p className="text-slate-500">District</p>
              <p className="font-medium">{store.district}</p>
            </div>
            <div>
              <p className="text-slate-500">State</p>
              <p className="font-medium">{store.state}</p>
            </div>
            <div>
              <p className="text-slate-500">PIN Code</p>
              <p className="font-medium">{store.pinCode}</p>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-1">Land</h2>
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Premises</p>
              <p className="font-medium">{store.premisesType || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Store Capacity</p>
              <p className="font-medium">{formattedCapacity}</p>
            </div>
            <div>
              <p className="text-slate-500">Opening Date</p>
              <p className="font-medium">{formatDisplayDate(store.openingDate)}</p>
            </div>
            <div>
              <p className="text-slate-500">Store Status</p>
              <p className="font-medium">{store.status}</p>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-1">Bank and KYC</h2>
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Account Holder</p>
              <p className="font-medium">{store.bankAndKyc.accountHolder}</p>
            </div>
            <div>
              <p className="text-slate-500">Bank Name</p>
              <p className="font-medium">{store.bankAndKyc.bankName}</p>
            </div>
            <div>
              <p className="text-slate-500">Account Number</p>
              <p className="font-medium">{store.bankAndKyc.maskedAccountNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">IFSC</p>
              <p className="font-medium">{store.bankAndKyc.ifscCode}</p>
            </div>
            <div>
              <p className="text-slate-500">Identity Number</p>
              <p className="font-medium">{store.bankAndKyc.maskedIdentityNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">KYC Status</p>
              <p className="font-medium">{store.bankAndKyc.kycStatus}</p>
            </div>
          </div>
        </section>

        <p className="text-[11px] text-slate-500 pt-2">
          Sensitive account and identity numbers are masked for privacy. Generated by FPC Desk.
        </p>
      </div>
    </PrintPortal>
  );
};
