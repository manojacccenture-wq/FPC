import { useMemo } from 'react';
import { useAppSelector } from '../../../app/store/hooks';
import { useGetFpcDetailsQuery } from '../api/fpcApi';
import type { FarmerDocumentLetterhead } from '../../farmers/types/farmerRegistrationDocument.types';

const buildInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/**
 * Letterhead of the FPC that owns the record being printed.
 *
 * Name, registered office and contact details come from the same FPC details
 * endpoint used by the dashboard; the logo reuses the active-membership logo
 * already held in the auth slice. Nothing is hardcoded and no extra request is
 * made beyond the cached FPC details query.
 */
export const useFpcLetterhead = (): FarmerDocumentLetterhead => {
  const { activeFpcId, activeFpcLogoUrl, currentUser } = useAppSelector((state) => state.auth);
  const { data: fpc } = useGetFpcDetailsQuery(activeFpcId ?? '', { skip: !activeFpcId });

  return useMemo(() => {
    const fpcName =
      fpc?.name?.trim() || currentUser?.activeFpcName?.trim() || currentUser?.organizationName?.trim() || '';

    const addressLines = [
      fpc?.addressLine1?.trim(),
      fpc?.addressLine2?.trim(),
      [fpc?.district?.trim(), fpc?.state?.trim()].filter(Boolean).join(', '),
      fpc?.pincode?.trim() ? `PIN - ${fpc.pincode.trim()}` : undefined,
    ].filter((line): line is string => Boolean(line));

    const contactLine = [fpc?.primaryMobile?.trim(), fpc?.primaryEmail?.trim()]
      .filter((value): value is string => Boolean(value))
      .join(' · ');

    return {
      fpcName,
      addressLines,
      contactLine,
      logoUrl: activeFpcLogoUrl || currentUser?.activeFpcLogoUrl || null,
      initials: buildInitials(fpcName),
    };
  }, [fpc, activeFpcLogoUrl, currentUser?.activeFpcName, currentUser?.activeFpcLogoUrl, currentUser?.organizationName]);
};

export default useFpcLetterhead;
