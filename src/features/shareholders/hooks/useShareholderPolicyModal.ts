import { useState, useCallback } from 'react';
import { resolveErrorMessage } from '../../../shared/forms/apiErrors';
import { usePageLoading } from '../../../shared/loading';
import { useUpdateFpcSharePolicyMutation } from '../../fpc/api/fpcApi';
import type {
  ShareholderBanner,
  ShareholderPolicyState,
} from '../types/shareholderDirectory.types';

export interface UseShareholderPolicyModalOptions {
  activeFpcId?: string | null;
  sharePolicy?: {
    faceValuePerShare?: number | null;
    maxSharesPerShareholder?: number | null;
  } | null;
  setBanner: (banner: ShareholderBanner) => void;
}

const INITIAL_POLICY_STATE: ShareholderPolicyState = {
  showPolicyModal: false,
  policyFaceValue: '',
  policyMaxShares: '',
};

/**
 * Owns Share Policy modal state and the `useUpdateFpcSharePolicyMutation` workflow.
 */
export function useShareholderPolicyModal({
  activeFpcId,
  sharePolicy,
  setBanner,
}: UseShareholderPolicyModalOptions) {
  const { withPageLoading } = usePageLoading();
  const [policyState, setPolicyState] = useState<ShareholderPolicyState>(INITIAL_POLICY_STATE);
  const [updateSharePolicy, { isLoading: isUpdatingPolicy }] = useUpdateFpcSharePolicyMutation();

  const openPolicyModal = useCallback(() => {
    setPolicyState({
      showPolicyModal: true,
      policyFaceValue: String(sharePolicy?.faceValuePerShare ?? 100),
      policyMaxShares: String(sharePolicy?.maxSharesPerShareholder ?? 100),
    });
  }, [sharePolicy?.faceValuePerShare, sharePolicy?.maxSharesPerShareholder]);

  const closePolicyModal = useCallback(() => {
    setPolicyState((prev) => ({ ...prev, showPolicyModal: false }));
  }, []);

  const setPolicyFaceValue = useCallback((value: string) => {
    setPolicyState((prev) => ({ ...prev, policyFaceValue: value }));
  }, []);

  const setPolicyMaxShares = useCallback((value: string) => {
    setPolicyState((prev) => ({ ...prev, policyMaxShares: value }));
  }, []);

  const handleSavePolicy = useCallback(async () => {
    if (!activeFpcId) return;
    setBanner(null);
    try {
      await withPageLoading(
        () =>
          updateSharePolicy({
            fpcId: activeFpcId,
            faceValuePerShare: Number(policyState.policyFaceValue),
            maxSharesPerShareholder: Number(policyState.policyMaxShares),
          }).unwrap(),
        { message: 'Updating share policy…' }
      );
      setPolicyState((prev) => ({ ...prev, showPolicyModal: false }));
      setBanner({ tone: 'success', text: 'FPC share policy updated successfully.' });
    } catch (err: unknown) {
      setBanner({
        tone: 'danger',
        text: resolveErrorMessage(err, 'Unable to update share policy.'),
      });
    }
  }, [
    activeFpcId,
    policyState.policyFaceValue,
    policyState.policyMaxShares,
    setBanner,
    updateSharePolicy,
    withPageLoading,
  ]);

  return {
    policyState,
    isUpdatingPolicy,
    openPolicyModal,
    closePolicyModal,
    setPolicyFaceValue,
    setPolicyMaxShares,
    handleSavePolicy,
  };
}
