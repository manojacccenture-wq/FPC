import { useState, useCallback } from 'react';
import type { UseFormSetValue } from 'react-hook-form';
import { useLazyGetFarmersPagedQuery } from '../../farmers/api/farmersApi';
import type { FarmerDto } from '../../../shared/api/endpoints/farmers.endpoints';
import { useLazyGetPersonPrefillQuery, useLazyGetPersonBankAccountsQuery, type MemberBankAccountDto } from '../../identity/api/identityApi';
import { formatDateToDMY } from '../../../shared/utils/date';
import type { ShareholderFormValues } from '../types/shareholderWizard.types';

interface UseShareholderFarmerLookupProps {
  setValue: UseFormSetValue<ShareholderFormValues>;
  onAccountsFetched?: (accounts: Array<{ id: string; bankName: string; maskedAccountNumber: string; ifscCode: string; isPrimary: boolean }>) => void;
}

export function useShareholderFarmerLookup({
  setValue,
  onAccountsFetched,
}: UseShareholderFarmerLookupProps) {
  const [triggerFarmerSearch, { isFetching: isSearchingFarmers }] = useLazyGetFarmersPagedQuery();
  const [triggerPersonPrefill, { isFetching: isFetchingPrefill }] = useLazyGetPersonPrefillQuery();
  const [triggerPersonBankAccounts, { isFetching: isFetchingBanks }] = useLazyGetPersonBankAccountsQuery();

  const [lookupError, setLookupError] = useState<string | null>(null);
  const [inlinePrefetchedMessage, setInlinePrefetchedMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const resetLookup = useCallback(() => {
    setLookupError(null);
    setInlinePrefetchedMessage(null);
    setValue('isFarmerLinked', false);
    setValue('farmerId', null);
  }, [setValue]);

  const lookupFarmer = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = rawCode.trim();
      if (!code) {
        setLookupError('Please enter a Farmer Member Code (e.g. FRM-000001).');
        return false;
      }

      setLookupError(null);
      setInlinePrefetchedMessage(null);

      try {
        // Step 1: Query farmers by search within active FPC tenant
        const searchResult = await triggerFarmerSearch({ search: code, pageSize: 5 }).unwrap();
        const farmers = searchResult.items ?? [];
        const matched = farmers.find(
          (f: FarmerDto) => f.memberCode && f.memberCode.trim().toUpperCase() === code.toUpperCase()
        ) ?? farmers[0];

        if (!matched || !matched.personId) {
          setLookupError(`Farmer with Member Code '${code}' not found in active FPC.`);
          return false;
        }

        // Step 2: Fetch Person prefill & check if already registered as Shareholder
        const prefill = await triggerPersonPrefill(matched.personId).unwrap();

        if (prefill.shareholderId || prefill.shareholderCode) {
          const shCode = prefill.shareholderCode || prefill.shareholderId;
          setLookupError(`Farmer ${code} is already registered as Shareholder ${shCode}.`);
          return false;
        }

        // Step 3: Populate form fields from matched farmer & person record
        setValue('farmerMemberCode', matched.memberCode);
        setValue('isFarmerLinked', true);
        setValue('farmerId', matched.id);
        setValue('personId', matched.personId);

        if (prefill.fullName) setValue('fullName', prefill.fullName);
        if (prefill.socialCategory) setValue('socialCategory', prefill.socialCategory);
        if (prefill.mobileNumber) setValue('mobileNumber', prefill.mobileNumber);
        if (prefill.maskedMobileNumber) setValue('maskedMobileNumber', prefill.maskedMobileNumber);
        if (prefill.maskedAadhaar) setValue('maskedAadhaar', prefill.maskedAadhaar);
        if (prefill.aadhaarLastFour) setValue('aadhaarLastFour', prefill.aadhaarLastFour);
        if (prefill.dateOfBirth) setValue('dateOfBirth', formatDateToDMY(prefill.dateOfBirth));
        if (prefill.gender) setValue('gender', prefill.gender);
        if (prefill.occupation) setValue('occupation', prefill.occupation);

        // Address fields
        if (prefill.state) setValue('state', prefill.state);
        if (prefill.district) setValue('district', prefill.district);
        if (prefill.block) setValue('blockName', prefill.block);
        if (prefill.gramPanchayat) setValue('gramPanchayat', prefill.gramPanchayat);
        if (prefill.village) setValue('village', prefill.village);
        if (prefill.pinCode) setValue('pinCode', prefill.pinCode);
        if (prefill.postalAddress) setValue('postalAddress', prefill.postalAddress);

        // Step 4: Fetch person-owned bank accounts
        try {
          const accounts = await triggerPersonBankAccounts(matched.personId).unwrap();
          if (accounts && accounts.length > 0) {
            onAccountsFetched?.(accounts);
            const primary = accounts.find((a: MemberBankAccountDto) => a.isPrimary) ?? accounts[0];
            if (primary) {
              setValue('selectedBankAccountId', primary.id);
              setValue('bankName', primary.bankName);
              setValue('maskedAccountNumber', primary.maskedAccountNumber);
              setValue('ifscCode', primary.ifscCode);
            }
          }
        } catch {
          // Bank accounts query failed gracefully; user can still type bank details manually
        }

        const successMsg = 'Farmer details fetched successfully and prefilled into the registration form.';
        setInlinePrefetchedMessage('Farmer details successfully prefetched.');
        setToastMessage(successMsg);
        return true;
      } catch (err: unknown) {
        const errorMsg =
          err && typeof err === 'object' && 'data' in err && typeof (err as { data: { detail?: string } }).data?.detail === 'string'
            ? (err as { data: { detail: string } }).data.detail
            : `Failed to fetch farmer details for '${code}'.`;
        setLookupError(errorMsg);
        return false;
      }
    },
    [triggerFarmerSearch, triggerPersonPrefill, triggerPersonBankAccounts, setValue, onAccountsFetched]
  );

  return {
    isSearching: isSearchingFarmers || isFetchingPrefill || isFetchingBanks,
    lookupError,
    inlinePrefetchedMessage,
    toastMessage,
    clearToast,
    lookupFarmer,
    resetLookup,
  };
}
