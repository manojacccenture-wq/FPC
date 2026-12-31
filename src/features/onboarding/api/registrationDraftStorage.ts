import type {
  FpcBasicDetailsFormData,
  FpcLegalRegistrationFormData,
  FpcFinancialInformationFormData,
  FpcBoardOfDirectorsFormData,
  FpcLogoDocumentsFormData,
  FpcAddressLocationFormData,
  FpcBusinessActivitiesFormData,
} from '../types';
import { offlineDb } from '../../../shared/offline/db';
import { isDemoModeActive } from '../../home-tour/demo/demoMode';

export interface DraftIdentifier {
  tokenOrId?: string | null;
  companyName?: string | null;
  email?: string | null;
}

export type DraftIdentifierInput = string | DraftIdentifier;

export interface AllOnboardingDrafts {
  step1: Partial<FpcBasicDetailsFormData> | null;
  step2: Partial<FpcLegalRegistrationFormData> | null;
  step3: Partial<FpcFinancialInformationFormData> | null;
  step4: Partial<FpcBoardOfDirectorsFormData> | null;
  step5: Partial<FpcLogoDocumentsFormData> | null;
  step6: Partial<FpcAddressLocationFormData> | null;
  step7: Partial<FpcBusinessActivitiesFormData> | null;
}

const STEP_COUNT = 7;
const STEP1_PREFIX = 'fpc_step1_';
const TOKEN_MAP_PREFIX = 'fpc_token_map_';
const COMPLETED_PREFIX = 'fpc_completed_';

export const stepDraftKey = (step: number, token: string): string => `fpc_step${step}_${token}`;
export const tokenMapKey = (tokenOrId: string): string => `${TOKEN_MAP_PREFIX}${tokenOrId}`;
export const completedKey = (token: string): string => `${COMPLETED_PREFIX}${token}`;

export function emptyOnboardingDrafts(): AllOnboardingDrafts {
  return {
    step1: null,
    step2: null,
    step3: null,
    step4: null,
    step5: null,
    step6: null,
    step7: null,
  };
}

function normalizeIdentifier(identifier?: DraftIdentifierInput | null): {
  tokenOrId?: string;
  companyName?: string;
  email?: string;
} {
  if (!identifier) return {};
  if (typeof identifier === 'string') {
    return { tokenOrId: identifier.trim() || undefined };
  }
  return {
    tokenOrId: identifier.tokenOrId?.trim() || undefined,
    companyName: identifier.companyName?.trim() || undefined,
    email: identifier.email?.trim() || undefined,
  };
}

function matchesCompanyOrEmail(
  draftCompanyRaw: unknown,
  draftEmailRaw: unknown,
  normCompany?: string,
  normEmail?: string,
  normId?: string
): boolean {
  const draftCompany = typeof draftCompanyRaw === 'string' ? draftCompanyRaw.trim().toLowerCase() : '';
  const draftEmail = typeof draftEmailRaw === 'string' ? draftEmailRaw.trim().toLowerCase() : '';

  const isCompanyMatch =
    Boolean(normCompany && draftCompany) &&
    (draftCompany === normCompany ||
      draftCompany.includes(normCompany!) ||
      normCompany!.includes(draftCompany));
  const isEmailMatch = Boolean(normEmail && draftEmail && draftEmail === normEmail);
  const isIdMatch = Boolean(normId && draftCompany && draftCompany.includes(normId));

  return isCompanyMatch || isEmailMatch || isIdMatch;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && Boolean(window.indexedDB);
}

/**
 * Asynchronously persists draft form data into Dexie.js IndexedDB (FpcOfflineDb -> formDrafts table)
 * as the primary persistent database.
 */
async function persistDexieDraft(token: string, step: number, data: unknown): Promise<void> {
  if (isDemoModeActive() || !hasIndexedDb()) return;
  try {
    await offlineDb.formDrafts.put({
      id: `${token}_step${step}`,
      fpcId: token,
      userId: 'anonymous',
      formKey: `onboard_step${step}`,
      dataJson: JSON.stringify(data),
      lastSavedAtUtc: new Date().toISOString(),
    });
  } catch (err) {
    console.warn(`Dexie persistence warning for step ${step}:`, err);
  }
}

function syncStepToLocalStorage(step: number, token: string, jsonOrValue: unknown): void {
  try {
    const serialized = typeof jsonOrValue === 'string' ? jsonOrValue : JSON.stringify(jsonOrValue);
    localStorage.setItem(stepDraftKey(step, token), serialized);
  } catch {
    // Storage quota exceeded or unavailable
  }
}

/**
 * Dedicated storage adapter for FPC onboarding registration drafts.
 * Isolates all `localStorage` and Dexie.js draft persistence/recovery away from API modules.
 * Stores non-sensitive form draft data only (never auth tokens).
 */
export const registrationDraftStorage = {
  /**
   * Resolves the active draft token key from:
   * 1. A direct raw security token string
   * 2. An invitation database UUID (via cached token mapping or localStorage draft scan)
   * 3. A company name or contact email matching a locally stored Step 1 draft
   */
  resolveDraftKey(identifier?: DraftIdentifierInput | null): string {
    if (!identifier) return '';
    if (isDemoModeActive()) {
      return normalizeIdentifier(identifier).tokenOrId || '';
    }
    if (typeof window === 'undefined') {
      return normalizeIdentifier(identifier).tokenOrId || '';
    }

    const { tokenOrId, companyName, email } = normalizeIdentifier(identifier);

    // 1. Direct hit on localStorage fpc_step1_<tokenOrId>
    if (tokenOrId && localStorage.getItem(stepDraftKey(1, tokenOrId))) {
      return tokenOrId;
    }

    // 2. Check cached token map in localStorage
    if (tokenOrId) {
      const mappedToken = localStorage.getItem(tokenMapKey(tokenOrId));
      if (mappedToken && localStorage.getItem(stepDraftKey(1, mappedToken))) {
        return mappedToken;
      }
    }

    // 3. Scan localStorage for fpc_step1_* keys where companyName, email, or id matches
    if (companyName || email || tokenOrId) {
      const normCompany = companyName?.toLowerCase();
      const normEmail = email?.toLowerCase();
      const normId = tokenOrId?.toLowerCase();

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(STEP1_PREFIX)) continue;

        try {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const parsed = JSON.parse(raw) as { legalName?: unknown; contactEmail?: unknown };

          if (matchesCompanyOrEmail(parsed.legalName, parsed.contactEmail, normCompany, normEmail, normId)) {
            const matchedToken = key.substring(STEP1_PREFIX.length);
            if (tokenOrId) {
              try {
                localStorage.setItem(tokenMapKey(tokenOrId), matchedToken);
              } catch {
                // Storage quota exceeded or disabled
              }
            }
            return matchedToken;
          }
        } catch {
          // Ignore unparseable values
        }
      }
    }

    return tokenOrId || '';
  },

  /** Reads a single step draft synchronously from localStorage. */
  getStepDraft<T>(identifier: DraftIdentifierInput, step: number): Partial<T> | null {
    if (isDemoModeActive() || typeof window === 'undefined') return null;
    const token = this.resolveDraftKey(identifier);
    if (!token) return null;
    try {
      const raw = localStorage.getItem(stepDraftKey(step, token));
      return raw ? (JSON.parse(raw) as Partial<T>) : null;
    } catch {
      return null;
    }
  },

  /** Reads stored drafts for all 7 steps in a single key resolution pass. */
  getAllDrafts(identifier: DraftIdentifierInput): AllOnboardingDrafts {
    if (isDemoModeActive() || typeof window === 'undefined') {
      return emptyOnboardingDrafts();
    }
    const token = this.resolveDraftKey(identifier);
    if (!token) {
      return emptyOnboardingDrafts();
    }

    const readStep = <T,>(step: number): Partial<T> | null => {
      try {
        const raw = localStorage.getItem(stepDraftKey(step, token));
        return raw ? (JSON.parse(raw) as Partial<T>) : null;
      } catch {
        return null;
      }
    };

    return {
      step1: readStep<FpcBasicDetailsFormData>(1),
      step2: readStep<FpcLegalRegistrationFormData>(2),
      step3: readStep<FpcFinancialInformationFormData>(3),
      step4: readStep<FpcBoardOfDirectorsFormData>(4),
      step5: readStep<FpcLogoDocumentsFormData>(5),
      step6: readStep<FpcAddressLocationFormData>(6),
      step7: readStep<FpcBusinessActivitiesFormData>(7),
    };
  },

  /** Dual-writes a step draft synchronously to localStorage and asynchronously to Dexie.js. */
  saveStepDraft(token: string, step: number, details: unknown): void {
    if (isDemoModeActive() || typeof window === 'undefined') return;
    syncStepToLocalStorage(step, token, details);
    void persistDexieDraft(token, step, details);
  },

  /** Marks an onboarding draft as completed in localStorage. */
  markCompleted(token: string): void {
    if (isDemoModeActive() || typeof window === 'undefined') return;
    try {
      localStorage.setItem(completedKey(token), 'true');
    } catch {
      // Storage unavailable
    }
  },

  /**
   * Asynchronously loads all 7 onboarding step drafts from Dexie.js IndexedDB,
   * syncs them to localStorage for synchronous reads, and returns the combined object.
   */
  async loadAllDraftsFromDexie(identifier: DraftIdentifierInput): Promise<AllOnboardingDrafts> {
    const result = emptyOnboardingDrafts();
    if (isDemoModeActive() || !hasIndexedDb()) return result;

    let token = this.resolveDraftKey(identifier);

    try {
      await offlineDb.initialize();

      // Fallback: attempt to match directly in Dexie when localStorage has no mapping
      if (!token) {
        const { tokenOrId, companyName, email } = normalizeIdentifier(identifier);
        if (tokenOrId) {
          token = tokenOrId;
        } else if (companyName || email) {
          const allStep1 = await offlineDb.formDrafts
            .where('formKey')
            .equals('onboard_step1')
            .toArray();
          const normComp = companyName?.toLowerCase();
          const normMail = email?.toLowerCase();

          for (const d of allStep1) {
            try {
              const p = JSON.parse(d.dataJson) as { legalName?: unknown; contactEmail?: unknown };
              if (matchesCompanyOrEmail(p.legalName, p.contactEmail, normComp, normMail)) {
                token = d.fpcId;
                break;
              }
            } catch {
              // Ignore invalid JSON
            }
          }
        }
      }

      if (!token) return result;

      const drafts = await offlineDb.formDrafts.where('fpcId').equals(token).toArray();
      const draftMap = new Map<number, unknown>();

      for (const draft of drafts) {
        const stepMatch = draft.formKey?.match(/onboard_step(\d+)/);
        if (stepMatch && draft.dataJson) {
          try {
            draftMap.set(parseInt(stepMatch[1], 10), JSON.parse(draft.dataJson));
          } catch {
            // Ignore unparseable
          }
        }
      }

      for (let s = 1; s <= STEP_COUNT; s++) {
        if (draftMap.has(s)) continue;
        try {
          let record = await offlineDb.formDrafts.get(`${token}_step${s}`);
          if (!record) {
            record = await offlineDb.formDrafts
              .where('[fpcId+userId+formKey]')
              .equals([token, 'anonymous', `onboard_step${s}`])
              .first();
          }
          if (record?.dataJson) {
            draftMap.set(s, JSON.parse(record.dataJson));
          }
        } catch {
          // Ignored
        }
      }

      if (draftMap.has(1)) {
        result.step1 = draftMap.get(1) as Partial<FpcBasicDetailsFormData>;
        syncStepToLocalStorage(1, token, result.step1);
      }
      if (draftMap.has(2)) {
        result.step2 = draftMap.get(2) as Partial<FpcLegalRegistrationFormData>;
        syncStepToLocalStorage(2, token, result.step2);
      }
      if (draftMap.has(3)) {
        result.step3 = draftMap.get(3) as Partial<FpcFinancialInformationFormData>;
        syncStepToLocalStorage(3, token, result.step3);
      }
      if (draftMap.has(4)) {
        result.step4 = draftMap.get(4) as Partial<FpcBoardOfDirectorsFormData>;
        syncStepToLocalStorage(4, token, result.step4);
      }
      if (draftMap.has(5)) {
        result.step5 = draftMap.get(5) as Partial<FpcLogoDocumentsFormData>;
        syncStepToLocalStorage(5, token, result.step5);
      }
      if (draftMap.has(6)) {
        result.step6 = draftMap.get(6) as Partial<FpcAddressLocationFormData>;
        syncStepToLocalStorage(6, token, result.step6);
      }
      if (draftMap.has(7)) {
        result.step7 = draftMap.get(7) as Partial<FpcBusinessActivitiesFormData>;
        syncStepToLocalStorage(7, token, result.step7);
      }
    } catch (err) {
      console.warn('Failed to load drafts from Dexie:', err);
    }

    return result;
  },

  /** Loads a specific step draft directly from Dexie.js IndexedDB and syncs to localStorage. */
  async getStepDraftFromDexie<T>(
    identifier: DraftIdentifierInput,
    step: number
  ): Promise<Partial<T> | null> {
    if (isDemoModeActive() || !hasIndexedDb()) return null;

    const token = this.resolveDraftKey(identifier);
    if (!token) return null;

    try {
      await offlineDb.initialize();

      let record = await offlineDb.formDrafts.get(`${token}_step${step}`);
      if (!record) {
        record = await offlineDb.formDrafts
          .where('[fpcId+userId+formKey]')
          .equals([token, 'anonymous', `onboard_step${step}`])
          .first();
      }

      if (record?.dataJson) {
        const parsed = JSON.parse(record.dataJson) as Partial<T>;
        syncStepToLocalStorage(step, token, record.dataJson);
        return parsed;
      }
    } catch (err) {
      console.warn(`Failed to get step ${step} draft from Dexie:`, err);
    }

    return null;
  },

  /** Caches invitation UUID / company name mappings to raw onboarding tokens. */
  saveTokenMapping(token: string, invitationId?: string | null, companyName?: string | null): void {
    if (isDemoModeActive() || typeof window === 'undefined' || !token) return;
    try {
      if (invitationId) {
        localStorage.setItem(tokenMapKey(invitationId), token);
      }
      if (companyName) {
        localStorage.setItem(tokenMapKey(companyName.toLowerCase()), token);
      }
    } catch {
      // Storage unavailable
    }
  },

  /** Counts locally saved onboarding steps (1-7, or 8 if completed) for a draft identifier. */
  countCompletedLocalSteps(identifier?: DraftIdentifierInput | null): number {
    if (typeof window === 'undefined' || !identifier) return 0;
    const tokenOrId = this.resolveDraftKey(identifier);
    if (!tokenOrId) return 0;

    try {
      if (localStorage.getItem(completedKey(tokenOrId)) === 'true') {
        return 8;
      }
    } catch {
      return 0;
    }

    let count = 0;
    for (let step = 1; step <= STEP_COUNT; step += 1) {
      try {
        const raw = localStorage.getItem(stepDraftKey(step, tokenOrId));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            count += 1;
          }
        }
      } catch {
        // Ignore unparseable entries
      }
    }
    return count;
  },

  /** Removes localStorage and Dexie onboarding drafts for the given token. */
  async clearOnboardingDraft(token: string): Promise<void> {
    if (isDemoModeActive()) return;
    try {
      if (typeof window !== 'undefined') {
        for (let step = 1; step <= STEP_COUNT; step++) {
          localStorage.removeItem(stepDraftKey(step, token));
        }
        localStorage.removeItem(completedKey(token));
      }

      if (hasIndexedDb()) {
        await offlineDb.formDrafts.where('fpcId').equals(token).delete();
      }
    } catch (err) {
      console.warn('Draft cleanup warning:', err);
    }
  },
};
