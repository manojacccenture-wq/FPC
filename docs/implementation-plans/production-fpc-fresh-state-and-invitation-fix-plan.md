# Production FPC Fresh-State Reset & Administrator Invitation Workflow Fix Plan

**Status:** Investigation & Implementation Planning Only (No Source Code Modified, No Further Production Deletion Executed)  
**Target Environment:** Production (`fpc_management_prd` & `https://fpc-rosy.vercel.app`)  
**Prepared:** 2026-12-17  

---

## 1. Executive Summary

After the Core Scope production FPC cleanup (`2026-12-17T11:43:25Z`) removed all 6 pre-existing partner/test FPCs and their 6 `FpcAdmin` memberships while preserving all 9 `users` accounts, two new FPCs were created in production:

1. **SandStones** (`01a283d3-879a-7557-85b0-6d2f3cde7e13`, invited at `11:46:48Z` for `nnjqhe74450@hekyl.com`).
2. **Ual Baha Farmer Producer Company Limited** (`01a283d6-2be5-71bf-aed5-294c938c41e7`, invited at `11:49:41Z` for `ualbahafpc@gmail.com`).

Both invitation emails rendered the `"Since you already have an existing administrator account, you can log in using your existing credentials to access <CompanyName>."` message (`IsNewUser = "false"`).

**Why this happened:** `FpcInvitationService.CreateInvitationAsync` classifies `isNewUser = (existingUser == null)` strictly by checking `users.Email`, and `Invitation.html` treats `IsNewUser != "true"` as `"you already have an existing administrator account"`. Both `nnjqhe74450@hekyl.com` and `ualbahafpc@gmail.com` already existed in the intentionally preserved `users` table from pre-reset test runs (`Testing_Revoke` and pre-reset `Ual Baha`), so `existingUser` matched even though neither user belonged to `SandStones` or `Ual Baha` prior to invitation creation.

**Critical deeper defect discovered:** Both `nnjqhe74450@hekyl.com` and `ualbahafpc@gmail.com` still have `must_change_password = true` in PostgreSQL (`users`), meaning **they never logged in once with their pre-reset temporary passwords**. Because `CreateInvitationAsync` treated them as existing accounts (`isNewUser = false`), no fresh temporary password was sent — locking dormant unactivated users out unless they trigger Forgot Password! In addition, `RevokeInvitationAsync` leaves Draft `fpcs` and active `user_fpc_memberships` behind, `Invitation.txt` omits credentials/branching, `email_outbox` omits `fpc_id`/`user_id`, and frontend `localStorage` matches drafts by company name (`fpc_token_map_*`, `fpc_step1_*`).

---

## 2. Email & Screenshot Analysis

Observed in production `email_outbox` (`id = 01a283d3-910d-710b-b118-35b1f4af996d` for **SandStones** and `01a283d6-354f-7ed8-bbb0-2eeb79a8414d` for **Ual Baha**):

- **Subject template** (`EmailTemplateCatalog.cs:14`): `"Invitation to Register {{ CompanyName }} - Tata Steel Foundation"` → `Invitation to Register SandStones - Tata Steel Foundation`.
- **Template payload (`template_data_json`):**
  `{"Email": "nnjqhe74450@hekyl.com", "LoginUrl": "https://fpc-rosy.vercel.app/login", "IsNewUser": "false", "CompanyName": "SandStones", "ExpiresAtUtc": "2027-01-16 11:46 UTC", "NominatedAdmin": "Test"}`
- **HTML template branch** (`Invitation.html:4-13`): Because `IsNewUser == "false"`, Scriban executes the `{{ else }}` branch:
  > *"Since you already have an existing administrator account, you can log in using your existing credentials to access **SandStones**."*
- **Plain-text template defect** (`Invitation.txt:1-13`): Contains neither `{{ TemporaryPassword }}` nor the `IsNewUser` conditional, so plain-text recipients never receive temporary credentials even for State A new users.

---

## 3. Current Invitation Decision Logic Trace

Trace: `FpcInvitationsController.CreateInvitation` (`FpcInvitationsController.cs:46`) → `FpcInvitationService.CreateInvitationAsync` (`FpcInvitationService.cs:50-283`) → `EmailService.SendAsync` (`EmailTemplateType.Invitation`) → `ScribanEmailTemplateRenderer` (`Invitation.html`).

Exact branch points in `FpcInvitationService.cs`:
1. **Lines 73–81 (Global active-invite lock by email):** Rejects if ANY `Pending` or `InProgress` unexpired `FpcInvitation` exists for `normalizedEmail` — does **not** scope to target company/FPC, blocking an activated multi-FPC admin from receiving a second pending FPC invite while their first FPC is in `Pending`/`InProgress`.
2. **Lines 92–100 (User existence lookup):**
   ```csharp
   var existingUser = await _dbContext.Users
       .IgnoreQueryFilters()
       .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);
   ```
3. **Lines 103–113 (Phone uniqueness):** Rejects with `409 Conflict` if `PhoneNumber` belongs to a *different* user row. Does not update `FullName` or `PhoneNumber` on dormant unactivated accounts.
4. **Line 115 (Binary classification):** `bool isNewUser = existingUser == null;`
   - Does **not** inspect `user_fpc_memberships`.
   - Does **not** inspect roles (`TsfAdmin` vs `FpcAdmin` vs 0 memberships).
   - Does **not** inspect `Tata Steel Foundation`.
   - Does **not** inspect whether `existingUser.MustChangePassword == true` (unactivated dormant account).
5. **Lines 147–192 (Atomic Draft FPC + Membership + Invitation creation):** Inside one transaction, creates a new `fpcs` row (`Status = Draft`), a new `user_fpc_memberships` row (`Role = FpcAdmin`, `IsActive = true`), and a new `fpc_invitations` row (`Id = fpcId`, `Status = Pending`). Notice: `FpcAdmin` membership in the new FPC does **not** pre-exist before this step — it is created *by* this step so that the invited admin can authenticate into `/login` and access the 8-step wizard (direct token-only links having been disabled in migration `20261208054936`).
6. **Lines 236–260 (Email dispatch):** Sends `EmailTemplateType.Invitation` with `IsNewUser = isNewUser ? "true" : "false"`, `TemporaryPassword = isNewUser ? temporaryPassword : "Use your existing password"`, and omits `FpcId` and `UserId` from `EmailRequest`.

---

## 4. Three Distinct Identity States & Expected Behavior

| Identity State | Sub-cases | Current Behavior | Required Behavior |
|---|---|---|---|
| **State A – New User** (`users` has no row for email) | Brand-new email | Creates `User` (`MustChangePassword = true`), Draft `Fpc`, `FpcAdmin` `UserFpcMembership`, `FpcInvitation`; sets `IsNewUser = "true"`, sends temp password (`Invitation.html` only). | Same account + immediate draft tenant membership lifecycle, **plus** fix `Invitation.txt` to include `Username/Email` & `TemporaryPassword` and set `EmailRequest.FpcId` & `UserId`. |
| **State A2 – Dormant / Unactivated User** (`users` row exists from prior deleted invite/FPC AND `MustChangePassword == true` — user never signed in) | E.g. `nnjqhe74450@hekyl.com`, `ualbahafpc@gmail.com` after reset | `isNewUser = false` → sends `"Use your existing password"` even though user never activated their account or lost pre-reset temp password! | When `existingUser != null && existingUser.MustChangePassword && !hasActivatedSession`, rotate/issue a fresh `temporaryPassword`, update `FullName`/`PhoneNumber` if no other active memberships exist, and render fresh-onboarding temporary credentials email! |
| **State B – Activated Existing User Without Membership in Target FPC** (`users` row exists with `MustChangePassword == false`) | **B1:** Preserved user with 0 memberships after reset<br>**B2:** Active `TsfAdmin` invited to manage an FPC<br>**B3:** Active `FpcAdmin` of FPC X invited to FPC Y | Sends ambiguous `"Since you already have an existing administrator account..."`; blocks B3 if FPC X is still Pending/InProgress. | Keep existing credentials untouched (`MustChangePassword` unchanged); send accurate wording: *"Your FPC Portal account (`{{ Email }}`) is ready. You have been added as an Administrator for **{{ CompanyName }}** — sign in with your existing portal password..."* (plus multi-FPC workspace switching hint when `HasOtherActiveMemberships == true`). |
| **State C – Existing User Already Belonging to Target FPC** | Re-inviting an email that already holds a membership / active invite for the same FPC | Cannot currently target an existing FPC ID (`CreateInvitationAsync` always generates a new `fpcId`); duplicate check only checks `FpcInvitations` globally by email without checking `UserFpcMemberships` per FPC. | Check `UserFpcMemberships` for target FPC (or if re-inviting for same company): prevent duplicate membership (`409 Conflict`: *"This user already holds an active membership/invitation for this FPC"*), while allowing an already-activated user from FPC X to be invited to distinct FPC Y. |

---

## 5. Production State Audit (`fpc_management_prd`, Observed Post-Reset)

### A. `fpcs` (`3` rows)

| FPC ID | Name | Status | Memberships | Persons | Docs | Farmers | Shareholders | Audit Logs |
|---|---|---|---:|---:|---:|---:|---:|---:|
| `01a1c4bc-13fc-79fb-9055-32fbea45a669` | Tata Steel Foundation | Approved (`2`) | 4 (`TsfAdmin`) | 0 | 0 | 0 | 0 | 7 |
| `01a283d3-879a-7557-85b0-6d2f3cde7e13` | SandStones | Draft (`0`) | 1 (`FpcAdmin`: `nnjqhe74450@hekyl.com`) | 0 | 0 | 0 | 0 | 1 |
| `01a283d6-2be5-71bf-aed5-294c938c41e7` | Ual Baha Farmer Producer Company Limited | Draft (`0`) | 1 (`FpcAdmin`: `ualbahafpc@gmail.com`) | 0 | 0 | 0 | 0 | 1 |

### B. `users` (`9` rows) & `user_fpc_memberships` (`6` rows)

- **4 TSF Platform Admins** (`manojkr@lhsindia.com`, `jraman@lhsindia.com`, `sakthinarayanankp@gmail.com`, `ankit.srivastava@tatasteelfoundation.org`): `must_change_password = f`, active `TsfAdmin` membership on `Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`).
- **2 Re-invited Users Linked to Post-Reset Draft FPCs:**
  - `nnjqhe74450@hekyl.com` (`full_name = "741"`, `must_change_password = t`, created `2026-12-17 11:27:12Z`) → active `FpcAdmin` membership on `SandStones` (`01a283d3-879a-7557-85b0-6d2f3cde7e13`).
  - `ualbahafpc@gmail.com` (`full_name = "Jyoti Mundri"`, `must_change_password = t`, created `2026-12-16 10:46:23Z`) → active `FpcAdmin` membership on `Ual Baha Farmer Producer Company Limited` (`01a283d6-2be5-71bf-aed5-294c938c41e7`).
- **3 Preserved Test Users With `0` FPC Memberships (from pre-reset cleanup):**
  - `so1y973360@olipii.com` (`must_change_password = f`) — 0 memberships.
  - `yonoli3629@datingbomb.com` (`must_change_password = t`) — 0 memberships.
  - `annaskitchen.jsr@gmail.com` (`must_change_password = f`) — 0 memberships.

### C & D. Invitations, Business Tables, Sequences, Logs & Tokens

- `fpc_invitations`: **2** rows (`SandStones`, `Ual Baha`). Both `status = 0` (`Pending`).
- All FPC business tables (`farmers`, `farmer_surveys`, `farmer_bank_accounts`, `shareholders`, `fpc_persons`, `fpc_documents`, `stores`, `business_partners`, `buyers`, `suppliers`, `fpc_business_activities`, `fpc_commodities`, `fpc_farmer_sequences`, `fpc_partner_sequences`, `approval_histories`, `idempotency_records`, `invalidation_outbox`): **0** rows.
- `audit_logs`: `3,236` rows (`3,033` global `0000...`, `7` TSF, `194` historical extinct-FPC logs preserved per previous instruction, `+2` for `SandStones` and `Ual Baha`).
- `email_outbox`: `74` rows (`72` post-cleanup + `2` new invitation rows for `SandStones` and `Ual Baha`, both with `fpc_id = NULL`, `user_id = NULL`).

### E. Application State, Browser Storage, Redux & Caches

- **Frontend Browser Storage:**
  - `authSlice.ts`: **Does not persist `activeFpcId` or `memberships` to `localStorage`** — hydrated exclusively from `/api/v1/auth/me` or login/switch responses (`sessionStorage` only stores `fpc_pending_2fa`).
  - `invitation.api.ts:76-130` & `registrationProgress.ts:38-59` & `OnboardNewFpcPage.tsx:220-232`: **STALE RISK FOUND!** These read/write `fpc_token_map_<id|companyName>`, `fpc_step1_<token>`, ..., `fpc_completed_<token>` in `localStorage` matching by `companyName` (`"Ual Baha Farmer Producer Company Limited"`). If the same browser was used before and after a reset with the same company name, old `localStorage` draft step data can resurface under a newly created FPC!
  - `supplier-procurement/store/cartPersistence.ts`: Scoped cleanly by `fpcId:userId` in `sessionStorage` and auto-cleared on logout/FPC switch.
- **Backend Caches (`ValkeyHybridCacheService` / L1):**
  - `TenantResolutionMiddleware`: `auth:platform_admin_verified:{userId}` (`5m`), `auth:assigned_tenant:{userId}` (`5m`).
  - `PermissionAuthorizationHandler`: `auth:live_role_perms:{userId}:{role}:{fpcId}` (`1m`).
  - After deleting any FPC or revoking any invitation, calling `_cacheService.RemoveAsync(...)` for affected users avoids even a 1–5 minute stale permission window.

---

## 6. "Complete Reset" State Boundaries (What Must Reset vs Preserve)

| Category | Exact Scope |
|---|---|
| **1. Global Infrastructure (PRESERVE 100%)** | `__EFMigrationsHistory`, `roles`, `sectors`, `business_activities`, `commodities`, `sector_commodities`, `business_activity_commodities`, `lgd_states`, `lgd_districts`, `lgd_villages`, `lgd_import_runs`, Hangfire schema/recurring jobs. |
| **2. TSF Platform Administration (PRESERVE 100%)** | `Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`), its `4` active `TsfAdmin` `user_fpc_memberships`, and TSF audit logs (`7`). |
| **3. User Identities & Auth (PRESERVE 100%)** | All `users` accounts (`9`), credentials, `refresh_tokens`, `password_reset_tokens`, `two_factor_tokens`, `email_verification_tokens`. *(Never delete `users` to force `"IsNewUser = true"`! Instead fix dormant `MustChangePassword` handling in `FpcInvitationService`.)* |
| **4. FPC-Specific State (RESET ONLY IF IN APPROVED SCOPE)** | Target partner/draft `fpcs`, `fpc_invitations`, their `user_fpc_memberships`, business tables, `fpc_documents`, sequences, `approval_histories`, tenant `audit_logs`, `invalidation_outbox`, `idempotency_records`. (Currently ONLY `SandStones` and `Ual Baha` exist if the user also wants those 2 reset before re-testing.) |
| **5. Invitation-Specific Cleanup / Revocation Fix** | Fix `RevokeInvitationAsync` so revoking an unstarted/draft invitation also deactivates/soft-deletes its zombie Draft `Fpc` and `UserFpcMembership` (`IsActive = false, IsDeleted = true`) and invalidates auth caches. |
| **6. Browser & Cache Refresh** | Purge legacy `fpc_token_map_*`, `fpc_step*_*`, `fpc_completed_*` entries from `localStorage` on login / onboarding load (or drop legacy `companyName`-based `localStorage` matching), and evict `auth:assigned_tenant:*` & `auth:live_role_perms:*` on membership change. |

---

## 7. New FPC Creation & Authorization Lifecycle Verification (Sections 8 & 9)

1. **`FpcInvitationService.CreateInvitationAsync`** creates:
   - `Fpc` (`Id = fpcId`, `Status = ApprovalStatus.Draft`, `IsActive = true`),
   - `UserFpcMembership` (`UserId = user.Id`, `FpcId = fpcId`, `RoleId = fpcAdminRole.Id`, `IsActive = true`),
   - `FpcInvitation` (`Id = fpcId`, `Status = InvitationStatus.Pending`).
   Notice creating `UserFpcMembership` immediately inside `CreateInvitationAsync` **is intentional** per deferred registration (`20261114080427`) + disabled direct links (`20261208054936`), and **does NOT cause the email bug** (`isNewUser` is evaluated at line 115 *before* creating `membership` at line 170!).
2. **`AuthHelpers.ResolveActiveAccess` / `TenantResolutionMiddleware` / `PermissionAuthorizationHandler`:**
   - `TsfAdmin` logs in with `ActiveFpcId = null` (Platform Root) and retains access via `Tata Steel Foundation` `TsfAdmin` membership; cross-tenant access requires explicit `TsfAdmin` authority + `[AllowCrossTenant]` and is blocked for all `FpcAdmin`-only PII/Farmer/Shareholder endpoints.
   - Inviting an existing user to a new FPC grants membership **strictly on `fpcId`** (`uq_user_fpc_memberships_user_id_fpc_id`); they are never granted access to other FPCs (`PermissionAuthorizationHandler` validates `m.FpcId == effectiveFpcId.Value`).
   - Wait: **Edge Case for Multi-FPC `FpcAdmin` Landing (`AuthHelpers.ResolveActiveAccess` line 43):** `user.Memberships.FirstOrDefault(...)` picks the first membership deterministically? Currently unordered `FirstOrDefault`! Ordering by `AssignedAtUtc` descending (or preferring newest active `Draft`/`Approved` membership) matches `TenantResolutionMiddleware.ResolveAssignedTenantAsync` line 189 (`OrderByDescending(m => m.AssignedAtUtc)`), ensuring an existing `FpcAdmin` invited to a newly created FPC lands cleanly or sees all memberships cleanly in Workspace Switcher!

---

## 8. Exact Root Cause

1. **Primary Root Cause (`IsNewUser` User-Row Check + Pre-Reset Existing Test Emails):**
   - Core Scope cleanup preserved all `users` rows (`nnjqhe74450@hekyl.com`, `ualbahafpc@gmail.com`).
   - `FpcInvitationService.CreateInvitationAsync` sets `bool isNewUser = existingUser == null;` by querying `users` by email (`FpcInvitationService.cs:92-115`).
   - Because `nnjqhe74450@hekyl.com` (from `Testing_Revoke`) and `ualbahafpc@gmail.com` (from old `Ual Baha`) already existed in `users`, `SandStones` and `Ual Baha` received `IsNewUser = "false"`, triggering `Invitation.html`'s `"Since you already have an existing administrator account..."` copy.
2. **Secondary Functional Bugs Exposed:**
   - **Dormant (`MustChangePassword == true`) Existing Users Locked Out:** Neither `nnjqhe74450@hekyl.com` nor `ualbahafpc@gmail.com` had ever changed their initial temporary password; `isNewUser = false` withheld a temporary password (`"Use your existing password"`), leaving unactivated users without working credentials.
   - **Imprecise Template Wording & Broken Plain-Text Template (`Invitation.html` / `Invitation.txt`):** `Invitation.html` assumed any row in `users` is an `"existing administrator account"`, and `Invitation.txt` omitted `IsNewUser` and `{{ TemporaryPassword }}` completely.
   - **`RevokeInvitationAsync` Leaves Active Draft FPC & Membership:** Revoking did not deactivate the Draft `Fpc` or `UserFpcMembership` (`FpcInvitationService.cs:337-359`).
   - **Global Pending Invite Block & `email_outbox` Missing Tenant/User IDs:** `CreateInvitationAsync` blocks pending email invites globally across different companies and omits `FpcId`/`UserId` on `EmailRequest`.
   - **Stale Browser `localStorage` Matching by `companyName`:** `invitation.api.ts` / `OnboardNewFpcPage.tsx` still cache/scan `fpc_token_map_*` and `fpc_step1_*` by `companyName`.

---

## 9. Implementation Plan (Awaiting Approval Before Any Changes)

### 9.1 Optional Data Reset Scope (ONLY if user approves resetting the 2 post-reset test drafts)
- Optionally delete the 2 newly created draft FPCs (`SandStones` `01a283d3-879a-7557-85b0-6d2f3cde7e13`, `Ual Baha Farmer Producer Company Limited` `01a283d6-2be5-71bf-aed5-294c938c41e7`), their 2 `fpc_invitations`, 2 `user_fpc_memberships`, 2 `audit_logs`, and 2 `email_outbox` rows **while still preserving all 9 `users`**, `Tata Steel Foundation`, and its 4 `TsfAdmin` memberships. *(Optional: only needed if you want to remove `SandStones` & `Ual Baha` before re-testing after code fixes are deployed.)*

### 9.2 Backend Changes (`D:\Manoj_Space\projects\FPC Backend`)

1. **`FpcInvitationService.cs` — `CreateInvitationAsync`:**
   - Replace single `bool isNewUser` assumption with clean **4-state classification**:
     - **State A (Brand-new `User`)**: `existingUser == null` → create `User` (`MustChangePassword = true`), generate `temporaryPassword`, send credentials block.
     - **State A2 (Dormant Unactivated `User` — never changed initial temp password)**: `existingUser != null && existingUser.MustChangePassword == true` (check `!IsDeleted && IsActive`):
       - Rotate `PasswordHash = PasswordHasher.HashPassword(freshTempPassword)` inside the transaction so the unactivated user receives working temporary credentials for the new FPC! (Also update `FullName` and `PhoneNumber` if they currently hold **0** active FPC memberships, avoiding stale old test names like `"741"`!).
       - Treat as issuing credentials (`InvitationMode = "new_or_dormant_credentials"` / `HasTemporaryCredentials = "true"`).
     - **State B (Activated Existing `User`, `MustChangePassword == false`, NOT in target FPC)**:
       - Do **not** reset password (`HasTemporaryCredentials = "false"`).
       - Set template flags: `AccountMode = "existing_user"` (`IsNewUser = "false"`), `HasOtherFpcMemberships` / `IsTsfAdmin` cleanly if needed.
     - **State C (Duplicate / Already in Target Company/FPC)**:
       - Scope duplicate-invitation check cleanly (`CompanyName` normalized + `Email`, OR active membership check when targeting an FPC) so an activated admin of FPC A can still be invited as admin of distinct FPC B, while preventing duplicate invitations/memberships for the same company/FPC.
   - Always populate `FpcId = fpc.Id` and `UserId = user.Id` on `EmailRequest` so `email_outbox` maintains clean tenant & user linkage.
   - Evict `auth:assigned_tenant:{user.Id:N}` and `auth:live_role_perms:{user.Id:N}:*` caches after membership creation.
2. **`FpcInvitationService.cs` — `RevokeInvitationAsync`:**
   - Inside transaction, when revoking a `Pending` / `InProgress` invitation (`invitationId == fpcId`), also deactivate and soft-delete the associated Draft `Fpc` (if still `Status == ApprovalStatus.Draft`) and its `UserFpcMembership` (`IsActive = false, IsDeleted = true`), and evict the user's auth cache so revoked draft admins cannot still sign into the revoked Draft FPC.
3. **`AuthHelpers.cs` — Deterministic Active Membership Resolution:**
   - Order `user.Memberships` cleanly (`OrderByDescending(m => m.AssignedAtUtc)`) in `ResolveActiveAccess` for non-TSF admins, matching `TenantResolutionMiddleware.ResolveAssignedTenantAsync`.
4. **Email Templates (`EmailTemplateCatalog.cs`, `Invitation.html`, `Invitation.txt`):**
   - Update `Invitation.html` `{{ else }}` copy so activated existing accounts receive clear, accurate guidance:
     - Distinguish *"You have been nominated as an Administrator for **{{ CompanyName }}**. Because your email (**{{ Email }}**) already has an active FPC Portal account, no new password was generated — sign in using your existing credentials to access **{{ CompanyName }}**."* (And clarify workspace switching if joining an additional FPC.)
   - Update `Invitation.txt` so plain-text emails match `Invitation.html` (include temporary credentials block when `HasTemporaryCredentials == "true"` / `IsNewUser == "true"`, and accurate existing-account instructions when `false`).
   - Optionally include existing-key backward compatibility in `EmailTemplateCatalog.Descriptors` so already-queued `email_outbox` rows (`status = 0`) never fail Scriban `StrictVariables = true`! *(Keep existing `RequiredDataKeys` `NominatedAdmin`, `CompanyName`, `ExpiresAtUtc`, `Email`, `IsNewUser`, `LoginUrl` and `SensitiveDataKeys` `TemporaryPassword`!)*.

### 9.3 Frontend Changes (`D:\Manoj_Space\projects\FPC`)

1. **`OnboardNewFpcPage.tsx` (`lines 218–237`) & `invitation.api.ts`:**
   - Remove deprecated `localStorage.setItem('fpc_token_map_...')` and remove/disable cross-company `localStorage` matching by `companyName` / `email` so post-reset FPCs never load pre-reset browser draft data.
2. **TSF Admin / FPC Workspace UX (`AppSidebar.tsx` / `SwitchWorkspace`):**
   - Confirm when a user holds multiple `FpcAdmin` memberships (State B3) or TSF + FPC memberships (Test 2), they can switch between active FPCs via `POST /api/v1/auth/switch-fpc` (`baseApi.util.resetApiState()` clears RTK Query cache automatically).

### 9.4 Authorization & Security Impact

- Zero relaxation of `[RequirePermission(...)]`, `[AllowCrossTenant]`, `TenantResolutionMiddleware`, `PermissionAuthorizationHandler`, or PostgreSQL `FORCE ROW LEVEL SECURITY`.
- Existing user passwords (`must_change_password = false`) are **never** overwritten or exposed; temporary password regeneration applies **strictly** when `MustChangePassword == true` (an unactivated account that never completed first-login password setup).

---

## 10. Testing Strategy & Manual Verification Scenarios

### Automated Backend Tests (`Fpc.Tests`)
- Unit/integration coverage in `FpcInvitationService` tests & `EmailTemplateTests`:
  - `CreateInvitation_NewEmail_CreatesUserWithTempPassword_AndRendersHtmlAndTextCredentials`
  - `CreateInvitation_DormantUnactivatedUser_RotatesTempPassword_AndSendsCredentials`
  - `CreateInvitation_ActivatedExistingUser_PreservesPassword_DoesNotOverwriteHash_SetsClearWording`
  - `CreateInvitation_SameCompanyPendingInvite_ThrowsConflict` vs `DistinctCompanyForActivatedAdmin_Succeeds`
  - `RevokeInvitation_DeactivatesDraftFpcAndMembership`
  - `InvitationTextTemplate_RendersBothNewAndExistingModes_WithoutScribanStrictVariableErrors`

### Manual End-to-End Verification Scenarios (Section 11)
1. **Test 1 — Completely new email address:** Invite `newadmin+1@example.com` for a fresh FPC → verify `users` created with `must_change_password = true`, `IsNewUser = "true"`, both HTML & TXT emails contain temp password, first login forces password change and opens the new Draft FPC workspace.
2. **Test 2 — Existing TSF Admin, not a member of the new FPC:** Invite an active `TsfAdmin` email for a new FPC → verify new Draft `Fpc` + `FpcAdmin` `UserFpcMembership` attached ONLY to the new FPC, `email_outbox` renders accurate `"already has an active FPC Portal account — sign in with existing credentials"` without creating duplicate `users` or weakening `TsfAdmin` role/access.
3. **Test 3 — Existing activated user without membership in the new FPC:** Invite an existing activated `FpcAdmin` from FPC A to FPC B → verify no duplicate `users` row, `IsNewUser = "false"`, password preserved, logging in grants access to FPC B via workspace switching. (And test dormant `must_change_password = true` account receives fresh temporary credentials!)
4. **Test 4 — Duplicate invitation / existing member of the same FPC:** Re-invite the same email for the same pending company/FPC → verify HTTP `409 Conflict` blocks duplicate invitations and duplicate memberships.
5. **Test 5 — Fresh FPC after approved cleanup:** Run approved cleanup of `SandStones` + `Ual Baha` (keeping `users`, `Tata Steel Foundation`, master data), deploy backend/frontend fixes, create a fresh FPC, invite a fresh admin, verify invitation email, login, and full tenant isolation.

---

## 11. Direct Answers to Final Questions (Section 13)

1. **Why does the new invitation say the recipient already has an administrator account?**  
   Because `FpcInvitationService.CreateInvitationAsync` (`line 92 & 115`) sets `isNewUser = (existingUser == null)` strictly by checking whether `users` contains a row with that email (`nnjqhe74450@hekyl.com` was preserved from pre-reset `Testing_Revoke`), and `Invitation.html` (`line 12`) prints *"Since you already have an existing administrator account..."* whenever `IsNewUser != "true"`.
2. **Is that message correct according to the actual user record?**  
   **No — it is misleading and functionally broken for this specific user.** `nnjqhe74450@hekyl.com` (`full_name = "741"`) has `must_change_password = true` in `users` (created `11:27:12Z` before the reset) — the user **never activated or logged in**, had 0 active FPCs after the reset, yet did not receive a temporary password for `SandStones`.
3. **Does the user already have a membership in the newly created FPC?**  
   **Not before the invitation.** Before `CreateInvitationAsync` ran, `nnjqhe74450@hekyl.com` had `0` rows in `user_fpc_memberships`. `CreateInvitationAsync` itself created both the `SandStones` Draft `fpcs` row and the `user_fpc_memberships` row (`lines 168–179`), AFTER evaluating `isNewUser = false` at line 115.
4. **Is an old FPC membership influencing the result?**  
   **No.** All 6 old `FpcAdmin` memberships were cleanly deleted at `11:43:25Z`. What influenced `isNewUser` was the preserved **`users`** row (`users.email`), not `user_fpc_memberships`.
5. **Is the invitation service correctly distinguishing user existence from FPC membership?**  
   **Partially / Insufficiently.** User-row lookup (`users`) and membership creation (`user_fpc_memberships`) are separate tables, **but** `CreateInvitationAsync`: (a) does not distinguish an activated user (`must_change_password = false`) from a dormant unactivated user (`must_change_password = true`), (b) blocks duplicate email invitations globally rather than per company/FPC, and (c) calls every existing `users` row an `"existing administrator account"` in `Invitation.html`.
6. **Is the new FPC being created with the correct tenant identity?**  
   **Yes.** `SandStones` (`01a283d3-879a-7557-85b0-6d2f3cde7e13`) and `Ual Baha` (`01a283d6-2be5-71bf-aed5-294c938c41e7`) each have a unique UUIDv7 `fpc_id`, `Status = Draft (0)`, and isolated `UserFpcMembership`.
7. **Are any stale invitations or memberships remaining?**  
   No pre-reset invitations or pre-reset `FpcAdmin` memberships remain. Currently `fpc_management_prd` has only: `Tata Steel Foundation` (`4` `TsfAdmin` memberships), `SandStones` (`1` pending invite + `1` membership), `Ual Baha` (`1` pending invite + `1` membership), and `3` preserved unattached `users` rows (`so1y973360@olipii.com`, `yonoli3629@datingbomb.com`, `annaskitchen.jsr@gmail.com`).
8. **What exactly needs to be reset?**  
   No full DB reset is needed. Only (if desired for a clean slate before re-testing) remove the 2 post-reset draft FPCs (`SandStones` and `Ual Baha`) + their invitations/memberships/outbox rows, clear any stale `fpc_step*_*` / `fpc_token_map_*` keys in `localStorage` on the admin's browser, and apply the backend + frontend fixes.
9. **What must be preserved?**  
   All `users` (`9`), auth tokens, `roles` (`7`), `Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`) + its `4` `TsfAdmin` memberships, global catalog (`sectors`, `business_activities`, `commodities`, mappings), and LGD geographical master data (`220,026` rows).
10. **Which backend methods need correction?**  
    - `FpcInvitationService.CreateInvitationAsync` (`D:\Manoj_Space\projects\FPC Backend\src\Fpc.Infrastructure\Services\FpcInvitationService.cs`)
    - `FpcInvitationService.RevokeInvitationAsync` (deactivate Draft FPC + membership on revoke)
    - `Invitation.html` & `Invitation.txt` (`D:\Manoj_Space\projects\FPC Backend\src\Fpc.Infrastructure\Email\Templates\Resources\`)
    - `EmailTemplateCatalog.cs` (backward-compatible template descriptor if new keys are added)
    - `AuthHelpers.ResolveActiveAccess` (deterministic `OrderByDescending(m => m.AssignedAtUtc)` ordering)
11. **Does this require database cleanup, code changes or both?**  
    **Primarily backend + frontend code changes** (plus an **optional** small cleanup of the 2 post-reset draft test FPCs `SandStones` & `Ual Baha` if you want them cleared before re-testing; no database schema migration is required).
12. **How will I verify a completely fresh FPC onboarding flow?**  
    Follow Scenarios 1–5 in Section 10 using a truly unused email (Test 1), a dormant/activated existing email (Tests 2–3), duplicate protection (Test 4), and end-to-end login + 8-step registration + TSF Admin approval (Test 5).

---

## 12. Rollback & Recovery Strategy

- All code fixes are non-destructive and backward-compatible with queued `email_outbox` rows (`status = 0`) because existing Scriban keys (`IsNewUser`, `TemporaryPassword`, etc.) remain populated.
- If optional cleanup of `SandStones` & `Ual Baha` is approved later, it executes inside a single `BEGIN ... COMMIT` transaction using their two exact UUIDs (`01a283d3-879a-7557-85b0-6d2f3cde7e13`, `01a283d6-2be5-71bf-aed5-294c938c41e7`) with full user/TSF-membership preservation assertions.
