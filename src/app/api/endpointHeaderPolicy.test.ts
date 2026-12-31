import { describe, expect, it } from 'vitest';
import {
  isDemoBypassUrl,
  isMultipartRequest,
  isPlatformOrAuthUrl,
  PLATFORM_OR_INVITATION_ENDPOINTS,
  shouldAttachActiveFpcHeader,
} from './endpointHeaderPolicy';

describe('endpointHeaderPolicy', () => {
  const EXPECTED_EXCLUDED_ENDPOINTS = [
    'completeInvitation',
    'validateFpcInvitation',
    'createFpcInvitation',
    'getFpcInvitations',
    'getOnboardRecords',
    'getFpcInvitationById',
    'revokeFpcInvitation',
    'uploadDocument',
    'approveFpc',
    'rejectFpc',
    'deleteFpc',
    'getFpcs',
    'getFpcsPaged',
    'getFpcById',
    'getFpcDetails',
    'getFpcDocumentContent',
    'getBusinessCatalog',
    'getCommoditiesPaged',
    'getActivitiesPaged',
    'createCommodity',
    'updateCommodity',
    'createActivity',
    'updateActivity',
  ];

  it('preserves the exact set of 23 excluded platform/invitation endpoints', () => {
    expect(PLATFORM_OR_INVITATION_ENDPOINTS.size).toBe(23);
    for (const endpoint of EXPECTED_EXCLUDED_ENDPOINTS) {
      expect(PLATFORM_OR_INVITATION_ENDPOINTS.has(endpoint)).toBe(true);
      expect(shouldAttachActiveFpcHeader(endpoint, 'fpc-123')).toBe(false);
    }
  });

  it('attaches X-Active-Fpc-Id for tenant-scoped endpoints when activeFpcId is present', () => {
    expect(shouldAttachActiveFpcHeader('getFarmersPaged', 'fpc-123')).toBe(true);
    expect(shouldAttachActiveFpcHeader('getFarmersPaged', null)).toBe(false);
    expect(shouldAttachActiveFpcHeader('getFarmersPaged', undefined)).toBe(false);
  });

  it('honors explicit skipActiveFpcHeader extra option for new platform endpoints', () => {
    expect(
      shouldAttachActiveFpcHeader('newPlatformEndpoint', 'fpc-123', { skipActiveFpcHeader: true })
    ).toBe(false);
    expect(
      shouldAttachActiveFpcHeader('newTenantEndpoint', 'fpc-123', { skipActiveFpcHeader: false })
    ).toBe(true);
  });

  it('detects multipart upload endpoints via policy set or extra.isFormData', () => {
    expect(isMultipartRequest('uploadDocument')).toBe(true);
    expect(isMultipartRequest('uploadFpcDocument')).toBe(true);
    expect(isMultipartRequest('uploadCustomFile', { isFormData: true })).toBe(true);
    expect(isMultipartRequest('createFarmer')).toBe(false);
  });

  it('classifies platform/auth URLs and demo bypass URLs accurately', () => {
    expect(isPlatformOrAuthUrl('/auth/me')).toBe(true);
    expect(isPlatformOrAuthUrl('/catalog/commodities')).toBe(true);
    expect(isPlatformOrAuthUrl('/fpcs/invitations')).toBe(true);
    expect(isPlatformOrAuthUrl('/farmers')).toBe(false);

    expect(isDemoBypassUrl('/auth/login')).toBe(true);
    expect(isDemoBypassUrl('/user-tours/status')).toBe(true);
    expect(isDemoBypassUrl('/email-verification/send')).toBe(true);
    expect(isDemoBypassUrl('/inventory/overview')).toBe(false);
  });
});
