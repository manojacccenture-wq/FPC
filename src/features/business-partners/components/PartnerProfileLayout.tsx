import React, { useState } from 'react';
import { ArrowLeft, Building2, Eye, FileText, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Alert,
  Badge,
  Button,
  Card,
  Modal,
} from '../../../shared/components';
import {
  useAddPartnerBankAccountMutation,
  useDeletePartnerBankAccountMutation,
  useRevealPartnerBankAccountMutation,
  useRevealPartnerMobileMutation,
  useSetPrimaryPartnerBankAccountMutation,
} from '../api/businessPartnersApi';
import { bankAccountSchema } from '../schemas/businessPartner.schema';
import type {
  BusinessPartnerStatus,
  BusinessPartnerSummaryDto,
  PartnerBankAccountInput,
} from '../types/businessPartner.types';

import { PartnerBankFields } from './PartnerBankFields';

import { PartnerRevealModal } from './PartnerRevealModal';

type BankFormValues = z.infer<typeof bankAccountSchema>;

interface PartnerProfileLayoutProps {
  partner: BusinessPartnerSummaryDto;
  roleCode: string;
  roleLabel: string;
  roleTypeOrCategoryLabel: string;
  roleStatus: BusinessPartnerStatus;
  editButtonLabel: string;
  commercialTermsCard: React.ReactNode;
  readOnly?: boolean;
  onBack: () => void;
  onEdit: () => void;
}

type ProfileTab = 'overview' | 'details' | 'transactions' | 'documents';

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'BP';

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-slate-500">{label}</span>
    <span className="text-sm font-medium text-slate-900">{value || '—'}</span>
  </div>
);

export const PartnerProfileLayout: React.FC<PartnerProfileLayoutProps> = ({
  partner,
  roleCode,
  roleLabel,
  roleTypeOrCategoryLabel,
  roleStatus,
  editButtonLabel,
  commercialTermsCard,
  readOnly = false,
  onBack,
  onEdit,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [revealMobileOpen, setRevealMobileOpen] = useState(false);
  const [revealBankId, setRevealBankId] = useState<string | null>(null);
  const [addBankOpen, setAddBankOpen] = useState(false);
  const [bankActionError, setBankActionError] = useState<string | null>(null);

  const [revealMobile] = useRevealPartnerMobileMutation();
  const [revealBank] = useRevealPartnerBankAccountMutation();
  const [addBankAccount, { isLoading: isAddingBank }] = useAddPartnerBankAccountMutation();
  const [setPrimaryBank] = useSetPrimaryPartnerBankAccountMutation();
  const [deleteBank] = useDeletePartnerBankAccountMutation();

  const bankForm = useForm<BankFormValues>({
    resolver: zodResolver(bankAccountSchema),
    defaultValues: {
      accountHolderName: partner.businessName,
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      branchName: '',
      accountType: 'Current',
    },
  });

  const handleAddBankSubmit = bankForm.handleSubmit(async (values) => {
    setBankActionError(null);
    try {
      await addBankAccount({ partnerId: partner.id, data: values as unknown as PartnerBankAccountInput }).unwrap();
      bankForm.reset();
      setAddBankOpen(false);
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setBankActionError(apiErr?.data?.detail || apiErr?.data?.message || 'Unable to add bank account.');
    }
  });

  const handleSetPrimary = async (bankId: string) => {
    setBankActionError(null);
    try {
      await setPrimaryBank({ partnerId: partner.id, bankId }).unwrap();
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setBankActionError(apiErr?.data?.detail || apiErr?.data?.message || 'Unable to update primary bank account.');
    }
  };

  const handleDeleteBank = async (bankId: string) => {
    setBankActionError(null);
    try {
      await deleteBank({ partnerId: partner.id, bankId }).unwrap();
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setBankActionError(apiErr?.data?.detail || apiErr?.data?.message || 'Unable to delete bank account.');
    }
  };

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'details', label: 'Details' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'documents', label: `Documents (${partner.documents.length})` },
  ];

  return (
    <div className="space-y-5 max-w-6xl">
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onBack}
          className="gap-1.5 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to all records
        </Button>
      </div>

      <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 font-bold text-base shrink-0">
              {getInitials(partner.businessName)}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{partner.businessName}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {partner.contactPerson} • {partner.district}, {partner.state}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant="neutral" size="sm">
                  {roleCode}
                </Badge>
                <Badge variant="neutral" size="sm">
                  {partner.partnerCode}
                </Badge>
                <Badge variant="brand" size="sm">
                  {roleTypeOrCategoryLabel}
                </Badge>
                <Badge variant={roleStatus === 'Active' ? 'success' : 'neutral'} size="sm" pill>
                  {roleStatus}
                </Badge>
                {partner.roles.length > 1 && (
                  <Badge variant="info" size="sm" pill>
                    Shared Partner (Buyer &amp; Supplier)
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {!readOnly && (
            <Button type="button" variant="primary" onClick={onEdit} className="gap-2 shrink-0">
              <Pencil className="w-4 h-4" />
              {editButtonLabel}
            </Button>
          )}
        </div>
      </Card>

      <div className="flex items-center gap-2 border-b border-slate-200 pb-2" role="tablist">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              variant="ghost"
              size="xs"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`h-auto min-h-0 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {(activeTab === 'overview' || activeTab === 'details') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-700" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Business &amp; contact details
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verified business identity and masked contact information
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6">
                <DetailRow label="GSTIN" value={partner.gstin} />
                <DetailRow label="PAN" value={partner.pan} />
                <DetailRow label="Contact person" value={partner.contactPerson} />
                <DetailRow
                  label="Mobile"
                  value={
                    <span className="inline-flex items-center gap-2">
                      <span>{partner.maskedMobileNumber}</span>
                      {!readOnly && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setRevealMobileOpen(true)}
                          className="h-auto min-h-0 p-0 text-xs font-semibold text-emerald-700 hover:bg-transparent hover:text-emerald-800 inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Reveal
                        </Button>
                      )}
                    </span>
                  }
                />
                <DetailRow label="Email" value={partner.email} />
                <DetailRow label="Location" value={`${partner.district}, ${partner.state} (${partner.pinCode})`} />
                <DetailRow label="Status" value={roleStatus} />
                <DetailRow label={roleLabel} value={roleTypeOrCategoryLabel} />
                <DetailRow label="Address" value={partner.address} />
                <DetailRow label="Record ID" value={`${roleCode} (${partner.partnerCode})`} />
              </div>
            </Card>

            {commercialTermsCard}
          </div>

          <div className="space-y-5">
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-sm font-semibold text-slate-900">Banking</h3>
                </div>
                {!readOnly && (
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    onClick={() => setAddBankOpen(true)}
                    className="gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add account
                  </Button>
                )}
              </div>

              {bankActionError && (
                <Alert tone="danger" title="Bank operation failed">
                  {bankActionError}
                </Alert>
              )}

              <div className="space-y-3">
                {partner.bankAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{acc.bankName}</span>
                      {acc.isPrimary && (
                        <Badge variant="success" size="sm" pill>
                          Primary
                        </Badge>
                      )}
                    </div>
                    <p className="text-slate-600 font-mono">
                      {acc.maskedAccountNumber} • IFSC {acc.ifscCode}
                    </p>
                    <p className="text-slate-500">{acc.accountHolderName}</p>
                    {!readOnly && (
                      <div className="pt-1 flex items-center gap-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setRevealBankId(acc.id)}
                          className="h-auto min-h-0 p-0 text-emerald-700 hover:bg-transparent hover:text-emerald-800 font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Reveal
                        </Button>
                        {!acc.isPrimary && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() => handleSetPrimary(acc.id)}
                              className="h-auto min-h-0 p-0 text-slate-600 hover:bg-transparent hover:text-slate-900 font-medium"
                            >
                              Set primary
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() => handleDeleteBank(acc.id)}
                              className="h-auto min-h-0 p-0 text-rose-600 hover:bg-transparent hover:text-rose-700 font-medium inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Bank account numbers are encrypted at rest and masked for privacy.
              </p>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <Card className="p-8 bg-white border border-slate-200/80 shadow-xs text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            No transactions recorded yet
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Sales, procurement, receivables, payables, and payment settlement history will populate here automatically once the transaction modules are enabled.
          </p>
        </Card>
      )}

      {activeTab === 'documents' && (
        <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-semibold text-slate-900">Partner Documents</h2>
          </div>
          {partner.documents.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No GST certificates, agreements, or KYC documents uploaded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {partner.documents.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{doc.fileName}</p>
                    <p className="text-slate-500">{doc.documentType}</p>
                  </div>
                  <span className="text-slate-400">
                    {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <PartnerRevealModal
        isOpen={revealMobileOpen}
        title="Reveal Contact Mobile Number"
        fieldLabel="Mobile Number"
        onClose={() => setRevealMobileOpen(false)}
        onReveal={async (reason) => {
          const res = await revealMobile({ partnerId: partner.id, reason }).unwrap();
          return res.mobileNumber;
        }}
      />

      <PartnerRevealModal
        isOpen={Boolean(revealBankId)}
        title="Reveal Bank Account Number"
        fieldLabel="Bank Account Number"
        onClose={() => setRevealBankId(null)}
        onReveal={async (reason) => {
          const res = await revealBank({
            partnerId: partner.id,
            bankId: revealBankId!,
            reason,
          }).unwrap();
          return `${res.accountNumber} (${res.bankName} • ${res.ifscCode})`;
        }}
      />

      <Modal
        isOpen={addBankOpen}
        onClose={() => setAddBankOpen(false)}
        title="Add Bank Account"
        size="md"
      >
        <form onSubmit={handleAddBankSubmit} className="space-y-4" noValidate>
          <PartnerBankFields
            register={bankForm.register}
            setValue={bankForm.setValue}
            getValues={bankForm.getValues}
            errors={bankForm.formState.errors}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddBankOpen(false)}
              disabled={isAddingBank}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isAddingBank}>
              Save Bank Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
