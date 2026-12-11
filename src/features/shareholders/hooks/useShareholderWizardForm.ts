import { useMemo } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useFpcForm } from '../../../shared/forms';
import { formatDateToDMY } from '../../../shared/utils/date';
import type { ShareholderDetailDto } from '../api/shareholdersApi';
import type { ShareholderFormValues } from '../types/shareholderWizard.types';
import { DEFAULT_SHAREHOLDER_FORM_VALUES } from '../types/shareholderWizard.types';
import { createShareholderFormSchema } from '../schemas/shareholder.schema';

export interface UseShareholderWizardFormOptions {
  existing?: ShareholderDetailDto;
  isFinalSubmit?: boolean;
}

export function useShareholderWizardForm({
  existing,
  isFinalSubmit = false,
}: UseShareholderWizardFormOptions = {}): UseFormReturn<ShareholderFormValues> {
  const initialValues = useMemo<ShareholderFormValues>(() => {
    if (!existing) {
      return DEFAULT_SHAREHOLDER_FORM_VALUES;
    }

    const initialSub = existing.subscriptions?.[0];
    const initialPayment = initialSub?.payments?.[0];

    const nominees =
      existing.nominees && existing.nominees.length > 0
        ? existing.nominees.map((n) => ({
            id: n.id,
            fullName: n.fullName,
            relationship: n.relationship,
            mobileNumber: n.maskedMobileNumber ?? '',
            dateOfBirth: formatDateToDMY(n.dateOfBirth),
            gender: n.gender ?? '',
            occupation: n.occupation ?? '',
            aadhaarNumber: '',
            aadhaarLastFour: n.aadhaarLastFour ?? '',
            maskedAadhaar: n.maskedAadhaar ?? '',
            isPrimary: n.isPrimary,
          }))
        : DEFAULT_SHAREHOLDER_FORM_VALUES.nominees;

    return {
      farmerMemberCode: existing.farmerCode ?? '',
      isFarmerLinked: Boolean(existing.farmerId),
      farmerId: existing.farmerId ?? null,
      personId: existing.personId ?? null,
      fullName: existing.fullName ?? '',
      socialCategory: existing.socialCategory ?? '',
      mobileNumber: existing.mobileNumber ?? '',
      maskedMobileNumber: existing.maskedMobileNumber ?? '',
      aadhaarNumber: '',
      aadhaarLastFour: existing.aadhaarLastFour ?? '',
      maskedAadhaar: existing.maskedAadhaar ?? '',
      dateOfBirth: formatDateToDMY(existing.dateOfBirth),
      occupation: existing.occupation ?? '',
      gender: existing.gender ?? '',
      nominees,

      state: existing.state ?? '',
      district: existing.district ?? '',
      stateCode: existing.stateCode ?? null,
      districtCode: existing.districtCode ?? null,
      blockName: existing.blockName ?? '',
      gramPanchayat: existing.gramPanchayat ?? '',
      village: existing.village ?? '',
      pinCode: existing.pinCode ?? '',
      postalAddress: existing.postalAddress ?? '',

      selectedBankAccountId: existing.selectedBankAccountId ?? null,
      bankName: existing.bankName ?? '',
      accountNumber: '',
      maskedAccountNumber: existing.maskedBankAccountNumber ?? '',
      ifscCode: existing.bankIfsc ?? '',

      sharesCount: initialSub?.sharesCount ?? existing.totalShares ?? 1,
      faceValuePerShare: existing.configuredFaceValuePerShare ?? 100,
      paymentMode: initialPayment?.paymentMode === 'CASH' ? 'CASH' : 'UPI',
      upiTransactionRef: initialPayment?.upiTransactionRef ?? '',
      consentAccepted: existing.consentAccepted ?? false,
    };
  }, [existing]);

  const isLinked = Boolean(existing?.farmerId || existing?.personId || existing?.maskedAadhaar);
  const schema = useMemo(
    () => createShareholderFormSchema(isFinalSubmit, isLinked),
    [isFinalSubmit, isLinked]
  );

  return useFpcForm<ShareholderFormValues>({
    schema,
    defaultValues: initialValues,
    values: initialValues,
    resetOptions: { keepDirtyValues: true },
  });
}
