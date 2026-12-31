import { describe, expect, it } from 'vitest';
import { identityApi } from './identityApi';

describe('identityApi', () => {
  it('registers all expected identity, bank account, and member document endpoints', () => {
    const endpointNames = Object.keys(identityApi.endpoints);
    expect(endpointNames).toEqual(
      expect.arrayContaining([
        'resolveIdentity',
        'getPersonPrefill',
        'revealPii',
        'getPersonBankAccounts',
        'createMemberBankAccount',
        'setPrimaryBankAccount',
        'softDeleteBankAccount',
        'revealBankAccount',
        'listMemberDocuments',
        'uploadMemberDocument',
      ])
    );
  });
});
