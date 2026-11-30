import { useState, useCallback } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { FarmerDetailDto } from '../../../shared/api/endpoints/farmers.endpoints';
import {
  useResolveIdentityMutation,
  useLazyGetPersonPrefillQuery,
} from '../../identity/api/identityApi';
import type { IdentityLookupMatch } from '../../../shared/components/identity';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';

export interface FarmerIdentityDecision {
  selectedCandidatePersonId?: string | null;
  decision: string;
  confirmationRemarks: string;
}

export interface UseFarmerIdentityResolutionOptions {
  existingFarmer?: FarmerDetailDto;
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  surveyForm: UseFormReturn<SurveyFormValues>;
  isEditMode?: boolean;
}

export function useFarmerIdentityResolution({
  existingFarmer,
  stepOneForm,
  surveyForm,
  isEditMode = Boolean(existingFarmer),
}: UseFarmerIdentityResolutionOptions) {
  const [resolveIdentity] = useResolveIdentityMutation();
  const [fetchPrefill] = useLazyGetPersonPrefillQuery();

  const [personId, setPersonId] = useState<string | null>(existingFarmer?.personId ?? null);
  const [maskedAadhaarDisplay, setMaskedAadhaarDisplay] = useState(
    existingFarmer?.maskedAadhaar ?? 'XXXX XXXX ----'
  );

  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'searching' | 'no_match' | 'matched' | 'linked' | 'error'
  >(existingFarmer?.personId ? 'linked' : 'idle');

  const [lookupMatches, setLookupMatches] = useState<IdentityLookupMatch[]>([]);
  const [linkedPersonMatch, setLinkedPersonMatch] = useState<IdentityLookupMatch | null>(
    existingFarmer?.personId
      ? {
          personId: existingFarmer.personId,
          fullName: existingFarmer.fullName,
          maskedAadhaar: existingFarmer.maskedAadhaar,
          village: existingFarmer.village,
          farmerCode: existingFarmer.memberCode,
          isFarmer: true,
        }
      : null
  );

  const [identityDecision, setIdentityDecision] = useState<FarmerIdentityDecision | null>(null);

  const handleSelectCandidate = useCallback(
    async (match: IdentityLookupMatch) => {
      setPersonId(match.personId);
      setLinkedPersonMatch(match);
      setLookupStatus('linked');
      setIdentityDecision({
        selectedCandidatePersonId: match.personId,
        decision: 'LINK_EXISTING',
        confirmationRemarks: 'Verified and linked by FPC Administrator.',
      });

      try {
        const prefill = await fetchPrefill(match.personId).unwrap();
        const currentProfile = stepOneForm.getValues();
        stepOneForm.setValue('fullName', currentProfile.fullName || prefill.fullName, { shouldDirty: true });
        if (prefill.fatherOrSpouseName) {
          stepOneForm.setValue('fatherOrSpouseName', currentProfile.fatherOrSpouseName || prefill.fatherOrSpouseName, { shouldDirty: true });
        }
        stepOneForm.setValue('mobileNumber', currentProfile.mobileNumber || prefill.mobileNumber, { shouldDirty: true });
        if (prefill.socialCategory && !currentProfile.socialCategory) {
          stepOneForm.setValue('socialCategory', prefill.socialCategory, { shouldDirty: true });
        }
        if (prefill.gender && !currentProfile.gender) {
          stepOneForm.setValue('gender', prefill.gender, { shouldDirty: true });
        }
        if (prefill.occupation && !currentProfile.occupation) {
          stepOneForm.setValue('occupation', prefill.occupation, { shouldDirty: true });
        }

        setMaskedAadhaarDisplay(prefill.maskedAadhaar);

        const currentSurvey = surveyForm.getValues();
        if (!currentSurvey.village.trim() && prefill.village) {
          surveyForm.setValue('village', prefill.village, { shouldDirty: true });
        }
        if (!currentSurvey.state.trim() && prefill.state) {
          surveyForm.setValue('state', prefill.state, { shouldDirty: true });
        }
        if (!currentSurvey.district.trim() && prefill.district) {
          surveyForm.setValue('district', prefill.district, { shouldDirty: true });
        }
        if (!currentSurvey.blockName.trim() && prefill.block) {
          surveyForm.setValue('blockName', prefill.block, { shouldDirty: true });
        }
        if (!currentSurvey.gramPanchayat.trim() && prefill.gramPanchayat) {
          surveyForm.setValue('gramPanchayat', prefill.gramPanchayat, { shouldDirty: true });
        }
        if (!currentSurvey.pinCode.trim() && prefill.pinCode) {
          surveyForm.setValue('pinCode', prefill.pinCode, { shouldDirty: true });
        }
      } catch {
        // Keep typed values cleanly
      }
    },
    [fetchPrefill, stepOneForm, surveyForm]
  );

  const handleIdentityLookup = useCallback(
    async (name: string, mobile: string, aadhaar: string) => {
      if (!isEditMode) {
        return;
      }

      if (!name.trim() && !mobile.trim() && !aadhaar.trim()) {
        return;
      }

      setLookupStatus('searching');
      try {
        const res = await resolveIdentity({
          aadhaarNumber: aadhaar.trim() || null,
          mobileNumber: mobile.trim() || null,
          fullName: name.trim() || null,
        }).unwrap();

        const mapped: IdentityLookupMatch[] = (res.candidates ?? []).map((c) => ({
          personId: c.personId,
          fullName: c.fullName,
          maskedAadhaar: c.maskedAadhaar,
          phoneNumber: c.maskedMobileNumber,
          village: c.village ?? undefined,
          farmerCode: c.farmerCode ?? undefined,
          shareholderCode: c.shareholderCode ?? undefined,
          isFarmer: c.hasFarmerProfile,
          isShareholder: c.hasShareholderProfile,
        }));

        if (res.exactMatch && mapped.length > 0) {
          await handleSelectCandidate(mapped[0]);
        } else if (mapped.length > 0) {
          setLookupMatches(mapped);
          setLookupStatus('matched');
        } else {
          setLookupMatches([]);
          setLookupStatus('no_match');
        }
      } catch {
        setLookupStatus('error');
      }
    },
    [isEditMode, resolveIdentity, handleSelectCandidate]
  );

  const handleUnlinkCandidate = useCallback(() => {
    setPersonId(null);
    setLinkedPersonMatch(null);
    setLookupStatus('idle');
    setIdentityDecision(null);
  }, []);

  const handleConfirmDistinct = useCallback(() => {
    if (lookupMatches.length > 0) {
      setIdentityDecision({
        selectedCandidatePersonId: lookupMatches[0].personId,
        decision: 'CREATE_NEW_DISTINCT',
        confirmationRemarks: 'Verified different person sharing mobile number.',
      });
    }
  }, [lookupMatches]);

  return {
    personId,
    setPersonId,
    maskedAadhaarDisplay,
    setMaskedAadhaarDisplay,
    lookupStatus,
    setLookupStatus,
    lookupMatches,
    linkedPersonMatch,
    identityDecision,
    handleIdentityLookup,
    handleSelectCandidate,
    handleUnlinkCandidate,
    handleConfirmDistinct,
  };
}
