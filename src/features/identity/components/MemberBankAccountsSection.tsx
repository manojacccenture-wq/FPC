import React, { useState } from 'react';
import { Landmark, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { Button, Card, Input, Select, Badge, Alert, ConfirmationModal } from '../../../shared/components';
import { RevealablePiiField } from '../../../shared/components/security';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { useLazyLookupIfscQuery } from '../../onboarding/api/ifscApi';
import {
  useGetPersonBankAccountsQuery,
  useCreateMemberBankAccountMutation,
  useSetPrimaryBankAccountMutation,
  useSoftDeleteBankAccountMutation,
  useRevealBankAccountMutation,
} from '../api/identityApi';
import { memberBankAccountFormSchema } from '../../farmers/schemas/farmer.schema';

export interface MemberBankAccountsSectionProps {
  personId?: string | null;
  selectedBankAccountId?: string | null;
  onSelectBankAccount: (bankAccountId: string | null) => void;
  defaultHolderName?: string;
  canRevealPii: boolean;
  readOnly?: boolean;
  title?: string;
  /** Hides the inline add-account form when the host step owns creation (Bank & KYC). */
  hideAddForm?: boolean;
}

/**
 * Shared person-scoped bank account selector & creator used by both Farmer and Shareholder workflows.
 * Enforces masked display, IFSC verification lookup, same-person ownership, and audited Reveal Securely.
 */
export const MemberBankAccountsSection: React.FC<MemberBankAccountsSectionProps> = ({
  personId,
  selectedBankAccountId,
  onSelectBankAccount,
  defaultHolderName = '',
  canRevealPii,
  readOnly = false,
  title = 'Member Bank Accounts',
  hideAddForm = false,
}) => {
  const { data: accounts = [], isFetching } = useGetPersonBankAccountsQuery(personId ?? '', {
    skip: !personId,
  });

  const [createBankAccount, { isLoading: isCreating }] = useCreateMemberBankAccountMutation();
  const [setPrimaryBankAccount] = useSetPrimaryBankAccountMutation();
  const [softDeleteBankAccount, { isLoading: isDeleting }] = useSoftDeleteBankAccountMutation();
  const [revealBankAccount] = useRevealBankAccountMutation();
  const [lookupIfsc, { isFetching: isLookingUpIfsc }] = useLazyLookupIfscQuery();

  const [showAddForm, setShowAddForm] = useState(false);
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [accountType, setAccountType] = useState('Savings');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  if (!personId) {
    return (
      <Alert tone="info" variant="soft" size="sm">
        Save or link the member identity in Step 1 first to attach or select a bank account belonging strictly to this member.
      </Alert>
    );
  }

  const handleIfscBlur = async () => {
    const code = ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) return;
    try {
      const details = await lookupIfsc(code).unwrap();
      if (details) {
        if (details.bank) setBankName(details.bank);
        if (details.branch) setBranchName(details.branch);
      }
    } catch {
      // Allow manual bank entry if IFSC service unavailable
    }
  };

  const handleAddAccount = async () => {
    const parsed = memberBankAccountFormSchema.safeParse({
      accountHolderName: holderName || defaultHolderName,
      accountNumber,
      ifscCode,
      bankName,
      branchName,
      accountType,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid bank account details.');
      return;
    }

    setFormError(null);
    try {
      const created = await createBankAccount({
        personId,
        accountHolderName: parsed.data.accountHolderName,
        accountNumber: parsed.data.accountNumber,
        ifscCode: parsed.data.ifscCode,
        bankName: parsed.data.bankName,
        branchName: parsed.data.branchName,
        accountType: parsed.data.accountType,
        isPrimary: accounts.length === 0,
      }).unwrap();

      onSelectBankAccount(created.id);
      setAccountNumber('');
      setIfscCode('');
      setBankName('');
      setBranchName('');
      setShowAddForm(false);
    } catch (err: unknown) {
      setFormError(resolveErrorMessage(err, 'Unable to add bank account.'));
    }
  };

  const handleMakePrimary = async (accountId: string) => {
    if (!personId) return;
    setFormError(null);
    try {
      await setPrimaryBankAccount({ id: accountId, personId }).unwrap();
      onSelectBankAccount(accountId);
    } catch (err: unknown) {
      setFormError(resolveErrorMessage(err, 'Unable to update primary bank account.'));
    }
  };

  const handleConfirmDelete = async (reason?: string) => {
    if (!deleteTargetId || !reason) return;
    await softDeleteBankAccount({ id: deleteTargetId, personId, reason }).unwrap();
    if (selectedBankAccountId === deleteTargetId) {
      onSelectBankAccount(null);
    }
    setDeleteTargetId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Landmark className="w-4 h-4 text-[#0F4C36]" />
          <h3 className="text-sm font-semibold text-primary">{title}</h3>
        </div>
        {!readOnly && !hideAddForm && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              setHolderName(defaultHolderName);
              setShowAddForm((prev) => !prev);
            }}
          >
            {showAddForm ? 'Cancel' : 'Add Bank Account'}
          </Button>
        )}
      </div>

      {formError && (
        <Alert tone="danger" variant="soft" size="sm" onClose={() => setFormError(null)}>
          {formError}
        </Alert>
      )}

      {isFetching ? (
        <p className="text-xs text-secondary">Loading bank accounts...</p>
      ) : accounts.length === 0 ? (
        <Alert tone="warning" variant="soft" size="sm">
          No bank account linked to this member yet.
        </Alert>
      ) : (
        <div className="space-y-3">
          {accounts.map((acct) => {
            const isSelected = selectedBankAccountId === acct.id;
            return (
              <Card
                key={acct.id}
                className={`p-4 border transition-colors ${
                  isSelected ? 'border-[#0F4C36] bg-emerald-50/30' : 'border-neutral-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-primary">{acct.accountHolderName}</span>
                      <Badge variant={isSelected ? 'success' : 'neutral'} size="sm">
                        {isSelected ? 'Selected' : acct.accountType ?? 'Savings'}
                      </Badge>
                      {acct.isPrimary && (
                        <Badge variant="brand" size="sm">
                          Primary
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-secondary">
                      {acct.bankName}
                      {acct.branchName ? ` · ${acct.branchName}` : ''} · IFSC: <span className="font-mono">{acct.ifscCode}</span>
                    </p>
                    <RevealablePiiField
                      recordKey={`bank:${acct.id}`}
                      label="Account Number"
                      maskedValue={acct.maskedAccountNumber}
                      canReveal={canRevealPii}
                      onReveal={async () => {
                        const res = await revealBankAccount({
                          id: acct.id,
                          reason: 'FPC Admin beneficiary verification',
                        }).unwrap();
                        return res.accountNumber;
                      }}
                    />
                  </div>

                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant={isSelected ? 'primary' : 'outline'}
                        size="xs"
                        leadingIcon={isSelected ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
                        onClick={() => onSelectBankAccount(acct.id)}
                      >
                        {isSelected ? 'Selected' : 'Select Account'}
                      </Button>
                      {!acct.isPrimary && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => void handleMakePrimary(acct.id)}
                        >
                          Make Primary
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="text-danger hover:text-danger"
                        aria-label="Delete bank account"
                        onClick={() => setDeleteTargetId(acct.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showAddForm && !readOnly && !hideAddForm && (
        <Card className="p-4 border border-neutral-200 bg-neutral-50/50 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wide text-secondary">New Owned Bank Account</h4>
          {formError && (
            <Alert tone="danger" variant="soft" size="sm">
              {formError}
            </Alert>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Account Holder Name"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
            />
            <Input
              label="Account Number"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="9–18 digit account number"
            />
            <Input
              label="IFSC Code"
              required
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
              onBlur={handleIfscBlur}
              helperText={isLookingUpIfsc ? 'Looking up IFSC details...' : 'Auto-fills bank and branch'}
              placeholder="SBIN0002054"
            />
            <Input
              label="Bank Name"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
            <Input
              label="Branch Name"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
            />
            <Select
              label="Account Type"
              value={accountType}
              onChange={(e) => setAccountType(e.target.value)}
              options={[
                { value: 'Savings', label: 'Savings Account' },
                { value: 'Current', label: 'Current Account' },
                { value: 'JanDhan', label: 'Jan Dhan / Basic Savings' },
              ]}
            />
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="primary" size="sm" isLoading={isCreating} onClick={handleAddAccount}>
              Save Bank Account
            </Button>
          </div>
        </Card>
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        title="Soft-Delete Bank Account"
        description="Removing this bank account clears primary links without deleting historical records. Please provide a reason."
        confirmLabel="Confirm Delete"
        variant="destructive"
        isLoading={isDeleting}
        remarksLabel="Reason for removal"
        remarksRequired
        remarksMinLength={5}
      />
    </div>
  );
};
