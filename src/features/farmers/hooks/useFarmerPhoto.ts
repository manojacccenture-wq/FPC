import { useListMemberDocumentsQuery } from '../../identity/api/identityApi';
import { useMemberDocumentPreview } from '../../../shared/hooks/useMemberDocumentPreview';
import type { MemberDocumentDto } from '../../identity/api/identityApi';

/** Document type (and owner scope) that stores the farmer's portrait. */
export const FARMER_PHOTO_DOCUMENT_TYPE = 'FarmerPhoto';
export const FARMER_DOCUMENT_OWNER_SCOPE = 'FARMER';

export interface FarmerPhoto {
  /** Newest persisted FarmerPhoto document, or null when none was uploaded. */
  photoDocument: MemberDocumentDto | null;
  /** Object URL of that document's content, ready for <img src>. */
  photoUrl: string | null;
  isLoading: boolean;
}

/**
 * Reads the farmer's current photograph through the existing member document
 * API. A photograph is optional, so every "missing" case resolves to `null`
 * rather than an error, and callers keep their existing placeholder.
 */
export function useFarmerPhoto(farmerId?: string | null): FarmerPhoto {
  const { data: documents = [], isFetching } = useListMemberDocumentsQuery(
    { ownerScope: FARMER_DOCUMENT_OWNER_SCOPE, ownerId: farmerId ?? '' },
    { skip: !farmerId }
  );

  const photoVersions = documents.filter(
    (document) => document.documentType === FARMER_PHOTO_DOCUMENT_TYPE
  );
  const latestApproved = photoVersions.find((document) => document.isLatest === true);
  const newestByVersion = [...photoVersions].sort(
    (left, right) => (right.versionNumber ?? 0) - (left.versionNumber ?? 0)
  )[0];

  const photoDocument = latestApproved ?? newestByVersion ?? null;
  const { url } = useMemberDocumentPreview(photoDocument?.id);

  return {
    photoDocument,
    photoUrl: url,
    isLoading: Boolean(farmerId) && isFetching,
  };
}
