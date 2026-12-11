import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  Select,
} from '../../../../../shared/components';
import { useFpcForm } from '../../../../../shared/forms/useFpcForm';
import { useDebouncedValue } from '../../../../../shared/hooks/useDebouncedValue';
import {
  useCreateBuyerMutation,
  useGetBuyerByIdQuery,
  useLookupBusinessPartnersQuery,
  useUpdateBuyerMutation,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerBankFields } from '../../../../../features/business-partners/components/PartnerBankFields';
import { PartnerExistingLookupBanner } from '../../../../../features/business-partners/components/PartnerExistingLookupBanner';
import { PartnerIdentityFields } from '../../../../../features/business-partners/components/PartnerIdentityFields';
import { BUYER_TYPE_OPTIONS } from '../../../../../features/business-partners/constants/partnerOptions';
import { createBuyerFormSchema } from '../../../../../features/business-partners/schemas/businessPartner.schema';
import type {
  BuyerProfileDto,
  PartnerLookupDto,
} from '../../../../../features/business-partners/types/businessPartner.types';

interface BuyerFormBodyProps {
  isEditMode: boolean;
  existing?: BuyerProfileDto;
  buyerId?: string;
}

const BuyerFormBody: React.FC<BuyerFormBodyProps> = ({ isEditMode, existing, buyerId }) => {
  const navigate = useNavigate();
  const [lookupSearch, setLookupSearch] = useState('');
  const [linkedPartner, setLinkedPartner] = useState<PartnerLookupDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const debouncedLookup = useDebouncedValue(lookupSearch, 300);
  const { data: lookupMatches = [] } = useLookupBusinessPartnersQuery(
    { search: debouncedLookup },
    { skip: isEditMode || debouncedLookup.trim().length < 2 }
  );

  const isLinking = !isEditMode && Boolean(linkedPartner);
  const schema = useMemo(
    () => createBuyerFormSchema(isEditMode, isLinking),
    [isEditMode, isLinking]
  );

  // The schema is conditional (linking an existing partner omits partner fields),
  // so the defaults are declared separately instead of being checked against the union.
  const defaultValues = {
      businessName: existing?.partner.businessName ?? '',
      gstin: existing?.partner.gstin ?? '',
      pan: existing?.partner.pan ?? '',
      contactPerson: existing?.partner.contactPerson ?? '',
      mobileNumber: '',
      landlineNumber: existing?.partner.landlineNumber ?? '',
      email: existing?.partner.email ?? '',
      address: existing?.partner.address ?? '',
      stateCode: existing?.partner.stateCode ?? 0,
      districtCode: existing?.partner.districtCode ?? 0,
      state: existing?.partner.state ?? '',
      district: existing?.partner.district ?? '',
      pinCode: existing?.partner.pinCode ?? '',
      buyerType: existing?.buyerType ?? 'Mill',
      creditLimit: existing?.creditLimit ?? 0,
      paymentTermsDays: existing?.paymentTermsDays ?? 30,
      status: existing?.status ?? 'Active',
      accountHolderName: '',
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      branchName: '',
      accountType: 'Current',
  };

  const {
    register,
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useFpcForm({
    schema,
    defaultValues,
  });

  const [createBuyer, { isLoading: isCreating }] = useCreateBuyerMutation();
  const [updateBuyer, { isLoading: isUpdating }] = useUpdateBuyerMutation();

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const v = values as Record<string, unknown>;
    try {
      if (isEditMode && buyerId) {
        await updateBuyer({
          id: buyerId,
          data: {
            partner: {
              businessName: String(v.businessName ?? ''),
              gstin: String(v.gstin ?? ''),
              pan: String(v.pan ?? ''),
              contactPerson: String(v.contactPerson ?? ''),
              mobileNumber: String(v.mobileNumber ?? ''),
              landlineNumber: v.landlineNumber ? String(v.landlineNumber) : null,
              email: String(v.email ?? ''),
              address: String(v.address ?? ''),
              stateCode: Number(v.stateCode),
              districtCode: Number(v.districtCode),
              pinCode: String(v.pinCode ?? ''),
              status: (v.status as 'Active' | 'Inactive') ?? 'Active',
            },
            buyerType: v.buyerType as BuyerProfileDto['buyerType'],
            creditLimit: Number(v.creditLimit ?? 0),
            paymentTermsDays: Number(v.paymentTermsDays ?? 30),
            status: (v.status as 'Active' | 'Inactive') ?? 'Active',
          },
        }).unwrap();
        navigate(`/fpc/buyers/${buyerId}`);
      } else if (linkedPartner) {
        const created = await createBuyer({
          existingBusinessPartnerId: linkedPartner.businessPartnerId,
          buyerType: v.buyerType as BuyerProfileDto['buyerType'],
          creditLimit: Number(v.creditLimit ?? 0),
          paymentTermsDays: Number(v.paymentTermsDays ?? 30),
          status: (v.status as 'Active' | 'Inactive') ?? 'Active',
        }).unwrap();
        navigate(`/fpc/buyers/${created.id}`);
      } else {
        const created = await createBuyer({
          partner: {
            businessName: String(v.businessName ?? ''),
            gstin: String(v.gstin ?? ''),
            pan: String(v.pan ?? ''),
            contactPerson: String(v.contactPerson ?? ''),
            mobileNumber: String(v.mobileNumber ?? ''),
            landlineNumber: v.landlineNumber ? String(v.landlineNumber) : null,
            email: String(v.email ?? ''),
            address: String(v.address ?? ''),
            stateCode: Number(v.stateCode),
            districtCode: Number(v.districtCode),
            pinCode: String(v.pinCode ?? ''),
            status: (v.status as 'Active' | 'Inactive') ?? 'Active',
          },
          bankAccount: {
            accountHolderName: String(v.accountHolderName ?? ''),
            accountNumber: String(v.accountNumber ?? ''),
            ifscCode: String(v.ifscCode ?? ''),
            bankName: String(v.bankName ?? ''),
            branchName: v.branchName ? String(v.branchName) : null,
            accountType: v.accountType ? String(v.accountType) : 'Current',
          },
          buyerType: v.buyerType as BuyerProfileDto['buyerType'],
          creditLimit: Number(v.creditLimit ?? 0),
          paymentTermsDays: Number(v.paymentTermsDays ?? 30),
          status: (v.status as 'Active' | 'Inactive') ?? 'Active',
        }).unwrap();
        navigate(`/fpc/buyers/${created.id}`);
      }
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setSubmitError(apiErr?.data?.detail || apiErr?.data?.message || 'Unable to save buyer.');
    }
  });

  const errMap = errors as Record<string, { message?: string } | undefined>;

  return (
    <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-5 max-w-4xl">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          {isEditMode ? 'EDIT MASTER RECORD' : 'NEW MASTER RECORD'}
        </p>
        <div className="mt-2 rounded-xl border border-slate-200/80 p-4">
          <h2 className="text-lg font-bold text-slate-900">
            {isEditMode ? `Edit ${existing?.partner.businessName}` : 'Add buyer'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add business identity, contact and payment terms.
          </p>
        </div>
      </div>

      {!isEditMode && (
        <PartnerExistingLookupBanner
          targetRole="BUYER"
          searchValue={lookupSearch}
          onSearchChange={setLookupSearch}
          matches={lookupMatches}
          selectedPartner={linkedPartner}
          onSelectPartner={setLinkedPartner}
          onClearSelection={() => setLinkedPartner(null)}
        />
      )}

      {submitError && (
        <Alert tone="danger" title="Could not save buyer">
          {submitError}
        </Alert>
      )}

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {isLinking ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Buyer type" required error={errMap.buyerType?.message}>
              <Select {...register('buyerType')}>
                {BUYER_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Credit limit (₹)" required error={errMap.creditLimit?.message}>
              <Input type="number" min={0} step="0.01" {...register('creditLimit')} />
            </FormField>

            <FormField
              label="Payment terms (days)"
              required
              error={errMap.paymentTermsDays?.message}
            >
              <Input type="number" min={0} max={365} {...register('paymentTermsDays')} />
            </FormField>

            <FormField label="Status" required error={errMap.status?.message}>
              <Select {...register('status')}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </FormField>
          </div>
        ) : (
          <>
            <PartnerIdentityFields
              register={register}
              control={control}
              setValue={setValue}
              errors={errors}
              nameLabel="Buyer name"
              namePlaceholder="Enter buyer name"
              roleSpecificFirstField={
                <FormField label="Buyer type" required error={errMap.buyerType?.message}>
                  <Select {...register('buyerType')}>
                    {BUYER_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              }
              roleSpecificBottomFields={
                <>
                  <FormField label="Credit limit (₹)" required error={errMap.creditLimit?.message}>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="₹0"
                      {...register('creditLimit')}
                    />
                  </FormField>
                  <FormField
                    label="Payment terms (days)"
                    required
                    error={errMap.paymentTermsDays?.message}
                  >
                    <Input type="number" min={0} max={365} {...register('paymentTermsDays')} />
                  </FormField>
                </>
              }
            />

            {!isEditMode && (
              <PartnerBankFields
                register={register}
                setValue={setValue}
                getValues={getValues}
                errors={errors}
              />
            )}
          </>
        )}

        <div className="rounded-xl bg-sky-50 border border-sky-200/80 px-4 py-3 flex items-center gap-2.5 text-xs text-sky-900">
          <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
          <span>
            Bank details stay masked in lists and profiles. Check identity numbers before saving.
          </span>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(isEditMode && buyerId ? `/fpc/buyers/${buyerId}` : '/fpc/buyers')}
            disabled={isCreating || isUpdating}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isCreating || isUpdating}>
            {isEditMode ? 'Save changes' : 'Save buyer'}
          </Button>
        </div>
      </form>
    </Card>
  );
};

export const BuyerFormPage: React.FC = () => {
  const { buyerId } = useParams<{ buyerId?: string }>();
  const isEditMode = Boolean(buyerId);
  const { data: existing, isLoading } = useGetBuyerByIdQuery(buyerId!, { skip: !isEditMode });

  if (isEditMode && isLoading) {
    return <div className="p-8 text-sm text-slate-500">Loading buyer record...</div>;
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
          AGRI BUSINESS
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Buyer master</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage master records. Changes are saved only when you confirm.
        </p>
      </div>

      <BuyerFormBody
        key={existing?.id ?? 'new-buyer'}
        isEditMode={isEditMode}
        existing={existing}
        buyerId={buyerId}
      />
    </div>
  );
};

export default BuyerFormPage;
