# Production FPC Data Cleanup Report & Approval Manifest

**Status:** **PENDING USER APPROVAL (Phases 1–5 Discovery, Dependency Map, Verified Backup & SQL Plan Completed — ZERO Production Rows Modified Yet)**  
**Target Environment:** Production PostgreSQL ONLY (`fpc_management_prd`)  
**Prepared:** 2026-12-17  

---

## 1. Executive Summary

A read-only audit of the production PostgreSQL database (`fpc_management_prd`, PostgreSQL 18.7) identified **7 rows in `fpcs`** and **6 rows in `fpc_invitations`**, alongside **9 active user accounts** (`users`) and **7 system roles** (`roles`).

**Critical Architectural Finding (Why Approval & Scope Distinction Are Essential):**
- **6 of the 7 `fpcs` rows** are customer/testing onboarded FPCs (`ANNAS Foods and Agro` + 5 recent test/onboarding drafts) matching the 6 rows in `fpc_invitations`.
- **The 7th `fpcs` row — `Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`)** — is the **Platform Admin Root Tenant Anchor** seeded on `2026-11-10`. It owns **0** farmers, **0** shareholders, **0** stores, **0** business partners, **0** directors, **0** documents, and **0** invitations, **but holds all 4 active `TsfAdmin` `user_fpc_memberships` rows**.
- Because `user_fpc_memberships.fpc_id` is `NOT NULL` (`ON DELETE RESTRICT`) and both `TenantResolutionMiddleware.VerifyPlatformAdminAuthorityAsync` and `PermissionAuthorizationHandler` require an active `UserFpcMembership` with `RoleType.TsfAdmin`, **deleting `Tata Steel Foundation` and its 4 memberships would immediately lock all 4 Platform Administrators out of `/admin/*` with HTTP 403 Forbidden.**

Therefore, this cleanup manifest recommends **Option A (Safe Standard Cleanup)**:
- Delete all **6 partner/test onboarded FPCs**, their **6 invitations**, their **6 `FpcAdmin` memberships**, and all **459 exclusively FPC-owned dependent records** (plus optional cleanup of **194** orphaned historical `audit_logs` and **15** historical `email_outbox` invitation rows from previously deleted test runs).
- **Preserve all 9 `users`**, **all 7 `roles`**, **all shared LGD/Catalog master data**, and **`Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`) + its 4 `TsfAdmin` memberships**.

A verified `pg_dump` custom-format backup (`2,670,424` bytes, 696 TOC entries) has already been created and verified with `pg_restore --list`. **No production rows have been modified or deleted.**

---

## 2. Production Database Identification

| Attribute | Verified Value |
|---|---|
| **Database Name** | `fpc_management_prd` |
| **PostgreSQL Version** | `PostgreSQL 18.7` (`aarch64-unknown-linux-gnu`) |
| **Host / Provider** | Neon managed PostgreSQL (`ep-fancy-sea-azzuo4zw-pooler.c-3.ap-southeast-1.aws.neon.tech`, SSL `require`) |
| **Database Size** | `67 MB` |
| **Connected Role** | `neondb_owner` (credentials redacted) |
| **EF Core Migrations Applied** | `31` (`20261107063758_InitialCreate_Foundation` through `20261210062823_AddFarmerAndSurveyLgdLocationCodes`) |
| **Total Tables** | `60` tables in `public` schema + `12` tables in `hangfire` schema (`72` total) |
| **Triggers in `public`** | `0` triggers |
| **RLS Policies Active** | `37` tenant tables with `rls_enabled = true`, `rls_forced = true` (`fpc_tenant_isolation_policy`) |

> **Important Schema Difference vs Local Development:** Production (`fpc_management_prd`) has 31 migrations up to `20261210062823_AddFarmerAndSurveyLgdLocationCodes`. Newer Produce Purchase, Sales Order, GST Tax Config, and Supplier Procurement tables from local development do **not** exist in production yet.

---

## 3. Current FPC and Onboarding Record Inventory

### 3.1 `fpcs` (7 Total Rows, All Active / Non-Deleted)

| Action | FPC ID | Name | Status | Location | Farmers | Shareholders | Other Connected Entities |
|---|---|---|---|---|---:|---:|---|
| **PRESERVE (Root Anchor)** | `01a1c4bc-13fc-79fb-9055-32fbea45a669` | Tata Steel Foundation | Approved (`2`) | East Singhbhum, Jharkhand | 0 | 0 | `4` `TsfAdmin` memberships, `7` `audit_logs` |
| **DELETE** | `01a23ba9-b5c0-768a-8f6a-614a68d4e4d4` | ANNAS Foods and Agro | Approved (`2`) | Jajpur, Odisha | 7 | 2 | `1` membership, `7` persons, `8` docs, `1` store (`STR001`), `1` BP (`BP-001` / `BUY-001` / `SUP-001`), `15` approvals, `328` audits |
| **DELETE** | `01a27e75-dd73-708f-914a-fa4b1416b5fc` | Ual Baha Farmer Producer Company Limited | Draft (`0`) | — | 0 | 0 | `1` membership (`ualbahafpc@gmail.com`), `1` audit |
| **DELETE** | `01a28228-98fe-70d4-98be-a00cf11619cd` | Testing_FPC | Draft (`0`) | — | 0 | 0 | `1` membership (`yonoli3629@datingbomb.com`), `1` audit |
| **DELETE** | `01a282a7-329b-72cb-b60f-ff752774dccb` | Testing_Email_Invite | Draft (`0`) | — | 0 | 0 | `1` membership (`so1y973360@olipii.com`), `2` audits |
| **DELETE** | `01a283c1-95b9-7794-aaa5-eb84ac0620b9` | Testing_Revoke | Draft (`0`) | — | 0 | 0 | `1` membership (`nnjqhe74450@hekyl.com`), `1` audit |
| **DELETE** | `01a283c2-bf1f-787b-ad1a-7cdd72290de5` | Testing_After_Revoke | Draft (`0`) | — | 0 | 0 | `1` membership (`nnjqhe74450@hekyl.com`), `1` audit |

### 3.2 `fpc_invitations` (6 Total Rows, All Active / Non-Deleted)

| Action | Invitation ID | Company Name | Nominated Admin | Email | Status |
|---|---|---|---|---|---|
| **DELETE** | `01a23ba9-b5c0-768a-8f6a-614a68d4e4d4` | ANNAS Foods and Agro | Raja | `annaskitchen.jsr@gmail.com` | Completed (`2`) |
| **DELETE** | `01a27e75-dd73-708f-914a-fa4b1416b5fc` | Ual Baha Farmer Producer Company Limited | Jyoti Mundri | `ualbahafpc@gmail.com` | Revoked (`4`) |
| **DELETE** | `01a28228-98fe-70d4-98be-a00cf11619cd` | Testing_FPC | Testing | `yonoli3629@datingbomb.com` | Pending (`0`) |
| **DELETE** | `01a282a7-329b-72cb-b60f-ff752774dccb` | Testing_Email_Invite | checking | `so1y973360@olipii.com` | Pending (`0`) |
| **DELETE** | `01a283c1-95b9-7794-aaa5-eb84ac0620b9` | Testing_Revoke | 741 | `nnjqhe74450@hekyl.com` | Revoked (`4`) |
| **DELETE** | `01a283c2-bf1f-787b-ad1a-7cdd72290de5` | Testing_After_Revoke | Tes | `nnjqhe74450@hekyl.com` | Pending (`0`) |

---

## 4. Complete FPC-Related Table Inventory (`60` Tables in `public`)

All 60 tables in `public` fall into four clear ownership tiers:

1. **System & Migration Tables (`__EFMigrationsHistory`, `roles`) — Preserve 100%**
2. **Global Master & Reference Data (`sectors`, `business_activities`, `commodities`, `sector_commodities`, `business_activity_commodities`, `lgd_states`, `lgd_districts`, `lgd_villages`, `lgd_import_runs`) — Preserve 100%**
3. **User Identity & Auth Tokens (`users`, `refresh_tokens`, `password_reset_tokens`, `email_verification_tokens`, `two_factor_tokens`) — Preserve 100%**
4. **FPC-Owned Tenant / Onboarding / Telemetry Tables:**
   - **FPC Master & Onboarding:** `fpcs`, `fpc_invitations`, `user_fpc_memberships`, `fpc_documents`, `fpc_persons`, `fpc_business_activities`, `fpc_commodities`, `fpc_farmer_sequences`, `fpc_partner_sequences`, `approval_histories`
   - **Farmers & Baseline Surveys:** `farmers`, `farmer_bank_accounts`, `farmer_surveys`, `farmer_survey_extensions`, `farmer_allied_activities`, `farmer_aquaculture_ponds`, `farmer_crops`, `farmer_farm_equipments`, `farmer_land_irrigations`, `farmer_licenses`, `farmer_livestocks`, `farmer_plantations`, `farmer_produce_details`
   - **Shareholders:** `shareholders`, `shareholder_nominees`, `share_capital_subscriptions`, `shareholder_payments`
   - **Stores & Business Partners:** `stores`, `store_inventory_summaries`, `store_monthly_sales`, `business_partners`, `business_partner_roles`, `business_partner_bank_accounts`, `business_partner_documents`, `buyers`, `suppliers`
   - **Tenant Logs / Outbox / Idempotency / Email:** `audit_logs`, `idempotency_records`, `idempotent_job_executions`, `invalidation_outbox`, `outbox_messages`, `pii_rate_limit_events`, `email_outbox`, `email_delivery_attempts`

---

## 5. Foreign-Key Dependency Map & RLS Analysis

Inspection of all **203 foreign-key constraints** in PostgreSQL (`information_schema.table_constraints` + `referential_constraints`) established the exact dependency topology:

```text
users ──< user_fpc_memberships >── roles
                 │ (ON DELETE RESTRICT)
                 ▼
                fpcs  <─── (1:1 shared PK/ID lifecycle) ─── fpc_invitations
                 │
                 ├── fpc_business_activities / fpc_commodities (CASCADE)
                 ├── fpc_farmer_sequences (CASCADE) / fpc_partner_sequences (RESTRICT)
                 ├── fpc_persons (RESTRICT)
                 │     ├── farmer_bank_accounts (RESTRICT)
                 │     ├── farmers (RESTRICT; nullable FKs -> farmer_bank_accounts, farmer_surveys [SET NULL])
                 │     │     └── farmer_surveys (RESTRICT; self-FK source_survey_id [SET NULL])
                 │     │           └── 10 farmer_* child survey tables (RESTRICT)
                 │     └── shareholders (RESTRICT; nullable FKs -> farmer_bank_accounts, farmers [SET NULL])
                 │           ├── shareholder_nominees (RESTRICT)
                 │           └── share_capital_subscriptions (RESTRICT)
                 │                 └── shareholder_payments (RESTRICT)
                 ├── business_partners (RESTRICT)
                 │     ├── business_partner_roles / _bank_accounts / _documents (RESTRICT)
                 │     └── buyers / suppliers (RESTRICT)
                 ├── stores (RESTRICT)
                 │     └── store_inventory_summaries / store_monthly_sales (RESTRICT)
                 └── fpc_documents (RESTRICT to fpcs, fpc_invitations, fpc_persons, farmers, farmer_surveys, shareholders, share_capital_subscriptions)
```

**Critical Technical Constraints Discovered:**
1. **Almost all domain FKs use `ON DELETE RESTRICT`** (`184+` FK edges), requiring strict bottom-up deletion ordering.
2. **Circular Nullable FKs between Farmers / Surveys / Bank Accounts / Shareholders:**
   - `farmers.initial_baseline_survey_id -> farmer_surveys` (`SET NULL`) while `farmer_surveys.farmer_id -> farmers` (`RESTRICT`).
   - `farmers.primary_bank_account_id -> farmer_bank_accounts` (`SET NULL`) while `farmer_bank_accounts.person_id -> fpc_persons` (`RESTRICT`).
   - `shareholders.selected_bank_account_id -> farmer_bank_accounts` and `shareholders.farmer_id -> farmers` (`SET NULL`).
   - Deleting parent rows without first setting those nullable pointers to `NULL` triggers FK violations.
3. **PostgreSQL RLS `WITH CHECK` Strictness:**
   - On 27 tenant tables (`farmers`, `farmer_surveys`, `shareholders`, `business_partners`, `stores`, etc.), `fpc_tenant_isolation_policy` allows `app.is_tsf_admin = 'true'` in `USING` (SELECT/DELETE) **but requires `fpc_id = app.current_fpc_id` in `WITH CHECK`** (INSERT/UPDATE).
   - Therefore, executing `UPDATE farmers SET ...` inside a loop that sets **both** `app.current_fpc_id` and `app.is_tsf_admin = 'true'` satisfies RLS natively **without ever disabling RLS**.
4. **Hangfire Background Jobs (`hangfire` schema):**
   - `119` job records (`118 Succeeded`, `1 Processing`), zero FK constraints to `public`, zero pending/enqueued jobs targeting the deleted FPCs.

---

## 6. Shared vs FPC-Owned Classification & User Preservation Strategy

### User Accounts (`users` — `9` Total, `9` Preserved, `0` Deleted)

| User Email | Full Name | Role | Current FPC Association | Post-Cleanup Status |
|---|---|---|---|---|
| `manojkr@lhsindia.com` | Manoj Kumar | `TsfAdmin` | Tata Steel Foundation | **Preserved** (`user` + active `TsfAdmin` membership intact) |
| `jraman@lhsindia.com` | J Raman | `TsfAdmin` | Tata Steel Foundation | **Preserved** (`user` + active `TsfAdmin` membership intact) |
| `sakthinarayanankp@gmail.com` | Sakthinarayanan K P | `TsfAdmin` | Tata Steel Foundation | **Preserved** (`user` + active `TsfAdmin` membership intact) |
| `ankit.srivastava@tatasteelfoundation.org` | Ankit Srivastava | `TsfAdmin` | Tata Steel Foundation | **Preserved** (`user` + active `TsfAdmin` membership intact) |
| `annaskitchen.jsr@gmail.com` | Raja | `FpcAdmin` | ANNAS Foods and Agro | **`user` Preserved**, FPC membership deleted |
| `ualbahafpc@gmail.com` | Jyoti Mundri | `FpcAdmin` | Ual Baha FPC Ltd | **`user` Preserved**, FPC membership deleted |
| `yonoli3629@datingbomb.com` | Testing | `FpcAdmin` | Testing_FPC | **`user` Preserved**, FPC membership deleted |
| `so1y973360@olipii.com` | checking | `FpcAdmin` | Testing_Email_Invite | **`user` Preserved**, FPC membership deleted |
| `nnjqhe74450@hekyl.com` | 741 | `FpcAdmin` | Testing_Revoke & Testing_After_Revoke | **`user` Preserved**, both FPC memberships deleted |

> **FpcAdmin Login Behavior Note:** Preserved `FpcAdmin` user records remain in `users` with their credentials, email verification, and security settings untouched. Because they hold no active `UserFpcMembership` after their FPC is removed, `AuthHelpers.ResolveActiveAccess` cleanly returns `403 Forbidden` (`"Your account does not hold an active enabled role (FpcAdmin or TsfAdmin)."`) until they are linked/invited to a new FPC.

---

## 7. Production Cleanup Manifest (Core Scope + Optional Orphan Cleanup)

| Table Name | PK / Key | Ownership / Condition | Current Rows | Delete (Core Scope) | Preserve | Notes |
|---|---|---|---:|---:|---:|---|
| `fpcs` | `id` | `id = ANY(target_6)` | 7 | **6** | **1** | Keeps `Tata Steel Foundation` anchor |
| `fpc_invitations` | `id` | `id = ANY(target_6)` | 6 | **6** | **0** | All 6 onboard invitations removed |
| `user_fpc_memberships` | `id` | `fpc_id = ANY(target_6)` | 10 | **6** | **4** | Only 4 `TsfAdmin` memberships kept |
| `users` | `id` | Preserved unconditionally | 9 | **0** | **9** | 100% preserved |
| `roles` | `id` | Global RBAC definitions | 7 | **0** | **7** | 100% preserved |
| `refresh_tokens` / `password_reset_tokens` / `two_factor_tokens` / `email_verification_tokens` | `id` | `user_id` owned | 177 / 8 / 3 / 0 | **0** | **188** | User auth infrastructure preserved |
| `fpc_documents` | `id` | `fpc_id = ANY(target_6) OR invitation_id = ANY(target_6)` | 8 | **8** | **0** | `ANNAS` onboarding & farmer photos |
| `fpc_persons` | `id` | `fpc_id = ANY(target_6)` | 7 | **7** | **0** | Directors & persons |
| `fpc_business_activities` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | FPC catalog links |
| `fpc_commodities` | `id` | `fpc_id = ANY(target_6)` | 4 | **4** | **0** | FPC catalog links |
| `fpc_farmer_sequences` | `fpc_id` | `fpc_id = ANY(target_6)` | 1 | **1** | **0** | Member code counter |
| `fpc_partner_sequences` | composite | `fpc_id = ANY(target_6)` | 3 | **3** | **0** | Partner/Buyer/Supplier counters |
| `approval_histories` | `id` | `fpc_id = ANY(target_6)` | 15 | **15** | **0** | Farmer/Shareholder/Survey approvals |
| `farmers` | `id` | `fpc_id = ANY(target_6)` | 7 | **7** | **0** | Registered farmers |
| `farmer_bank_accounts` | `id` | `fpc_id = ANY(target_6)` | 5 | **5** | **0** | Farmer bank accounts |
| `farmer_surveys` | `id` | `fpc_id = ANY(target_6)` | 9 | **9** | **0** | Baseline surveys |
| `farmer_survey_extensions` | `farmer_survey_id` | `fpc_id = ANY(target_6)` | 18 | **18** | **0** | Survey extensions |
| `farmer_allied_activities` | `id` | `fpc_id = ANY(target_6)` | 3 | **3** | **0** | Baseline sub-table |
| `farmer_aquaculture_ponds` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Baseline sub-table |
| `farmer_crops` | `id` | `fpc_id = ANY(target_6)` | 10 | **10** | **0** | Baseline sub-table |
| `farmer_land_irrigations` | `id` | `fpc_id = ANY(target_6)` | 7 | **7** | **0** | Baseline sub-table |
| `farmer_livestocks` | `id` | `fpc_id = ANY(target_6)` | 9 | **9** | **0** | Baseline sub-table |
| `farmer_plantations` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Baseline sub-table |
| `farmer_produce_details` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Baseline sub-table |
| `farmer_farm_equipments` / `farmer_licenses` | `id` | `fpc_id = ANY(target_6)` | 0 / 0 | **0** | **0** | Empty |
| `shareholders` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Approved shareholders |
| `shareholder_nominees` | `id` | `fpc_id = ANY(target_6)` | 3 | **3** | **0** | Nominees |
| `share_capital_subscriptions` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Capital subscriptions |
| `shareholder_payments` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Capital payment entries |
| `business_partners` | `id` | `fpc_id = ANY(target_6)` | 1 | **1** | **0** | `BP-001` |
| `business_partner_roles` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Buyer + Supplier roles |
| `business_partner_bank_accounts` | `id` | `fpc_id = ANY(target_6)` | 1 | **1** | **0** | Partner bank details |
| `business_partner_documents` | `id` | `fpc_id = ANY(target_6)` | 0 | **0** | **0** | Empty |
| `buyers` / `suppliers` | `id` | `fpc_id = ANY(target_6)` | 1 / 1 | **1 / 1** | **0** | `BUY-001` / `SUP-001` |
| `stores` | `id` | `fpc_id = ANY(target_6)` | 1 | **1** | **0** | `STR001` (`kadma 1`) |
| `store_inventory_summaries` / `store_monthly_sales` | `id` | `fpc_id = ANY(target_6)` | 0 / 0 | **0** | **0** | Empty |
| `idempotency_records` | `id` | `fpc_id = ANY(target_6)` | 2 | **2** | **0** | Tenant request idempotency |
| `invalidation_outbox` | `id` | `fpc_id = ANY(target_6)` | 12 | **12** | **0** | Tenant cache invalidation |
| `idempotent_job_executions` / `outbox_messages` / `pii_rate_limit_events` | — | `fpc_id = ANY(target_6)` | 0 / 0 / 0 | **0** | **0** | Empty |
| `audit_logs` | `id` | `fpc_id = ANY(target_6)` (+ opt. extinct) | 3,568 | **334** (+194 opt.) | **3,040** (or 3,234) | `3,033` global (`0000...`) + `7` TSF kept |
| `email_outbox` | `id` | `FpcInvitation` for `target_6` (+ opt. extinct) | 78 | **6** (+15 opt.) | **57** (or 72) | Keeps `PasswordReset` (8) & `TwoFactor` (49) |
| `email_delivery_attempts` | `id` | Cascade from deleted `email_outbox` | 87 | **14** (+15 opt.) | **58** (or 73) | Cascades cleanly |
| `sectors`, `business_activities`, `commodities`, `sector_commodities`, `business_activity_commodities` | `id` | Global master catalog | 20 / 40 / 134 / 163 / 153 | **0** | **510** | Preserved 100% |
| `lgd_states`, `lgd_districts`, `lgd_villages`, `lgd_import_runs` | `code`/`id` | National LGD master | 5 / 151 / 219,863 / 7 | **0** | **220,026** | Preserved 100% |

**Totals (Core Scope):** **511** rows removed across target FPC entities (`6` FPCs, `6` invitations, `6` memberships, `493` business/log/email/cascade rows), **optional +224 historical orphan rows** (`194` extinct-FPC `audit_logs`, `15` historical `email_outbox`, `15` `email_delivery_attempts`), **9/9 `users` preserved**, **100% shared catalog & LGD preserved**.

---

## 8. Exact Deletion Order & SQL Execution Script

1. Within a single PostgreSQL transaction (`BEGIN ... COMMIT`), verify `current_database() = 'fpc_management_prd'`.
2. For each of the 6 `v_target_fpc_ids`, set both `app.current_fpc_id` and `app.is_tsf_admin = 'true'` locally (`set_config(..., true)`) so RLS `USING` and `WITH CHECK` pass without disabling RLS.
3. Nullify nullable circular FKs (`farmers.initial_baseline_survey_id`, `farmers.primary_bank_account_id`, `shareholders.selected_bank_account_id`, `shareholders.farmer_id`, `farmer_surveys.source_survey_id`).
4. Delete leaf rows (`fpc_documents`, `shareholder_*`, `farmer_*` survey sub-tables, `store_*`, `buyers`, `suppliers`, `business_partner_*`).
5. Delete mid-level aggregates (`shareholders`, `farmer_surveys`, `farmers`, `farmer_bank_accounts`, `business_partners`, `stores`).
6. Delete direct FPC config, sequences, telemetry, `email_outbox` (`FpcInvitation`), and target `user_fpc_memberships`.
7. Delete `fpc_invitations` and `fpcs` for the 6 target IDs.
8. Run in-transaction assertions verifying `users` count is unchanged (`9`), active `TsfAdmin` memberships equal `4`, and `0` target FPCs remain before committing.

*(Exact script staged at `C:\Users\LHS\.gemini\antigravity\brain\323e4995-7037-4a28-86f0-b5ff4553147d\scratch\production_fpc_cleanup.sql`.)*

---

## 9. Backup and Recovery Strategy

| Item | Verified Detail |
|---|---|
| **Backup File Path** | `C:\Users\LHS\.gemini\antigravity\brain\323e4995-7037-4a28-86f0-b5ff4553147d\scratch\fpc_management_prd_pre_cleanup_20261217.dump` |
| **Format** | PostgreSQL `pg_dump` Custom Format (`-Fc`, `PostgreSQL 18.6` client against `18.7` server) |
| **Verified Size** | `2,670,424` bytes |
| **Creation Timestamp (UTC)** | `2026-12-17T11:38:18.8768494Z` |
| **Integrity Check** | `pg_restore --list` succeeded (`696` TOC entries) |
| **Recovery Path** | Restore full database or selective tables via `pg_restore -d fpc_management_prd --clean --if-exists <backup.dump>` (or Neon PITR branch restore). |

> **External Storage Advisory:** Removing the `8` `fpc_documents` records (`7` onboarding docs + `1` farmer photo belonging to `ANNAS Foods and Agro`) removes all database pointers safely. Their remote Cloudinary blobs become unreferenced and are untouched by SQL cleanup.

---

## 10. Backend & Frontend Empty-FPC Code Review

| Component / Area | Finding | Impact |
|---|---|---|
| `OnboardRecordService.GetOnboardRecordsPagedAsync` | Handles 0 results cleanly (`PagedResult.Empty`), **however** queries `Fpcs.Where(f => !f.IsDeleted)` without excluding the root `Tata Steel Foundation` tenant row. | After Option A deletes the 6 partner FPCs, `/admin/onboard` (`All`/`Active`) will show `Tata Steel Foundation` (`1` row), while `Onboarding` filter shows `0` rows cleanly. |
| `FpcService.GetFpcsPagedAsync` / `AllFpcsPage.tsx` | Handles empty lists cleanly (`No directory entries found`). | Safe. |
| `TsfAdminDashboardPage.tsx` | Uses static placeholder KPI numbers (`Active FPCs: 24`, `Registered Farmers: 14,820`, etc.). | Safe (no crashes on 0 partner FPCs). |
| `AuthService` & `TenantResolutionMiddleware` | `TsfAdmin` logs in with `ActiveFpcId = null` (Platform Root) as long as `Tata Steel Foundation` + its 4 `TsfAdmin` memberships exist. | **4 TSF Admins continue logging in cleanly.** Displaced `FpcAdmin` accounts remain in `users` and receive a clean `403 Forbidden` if logging in before re-invitation. |
| Hangfire & Background Workers | No pending Hangfire jobs reference deleted FPCs; workers handle 0 tenant rows safely. | Safe. |

---

## 11. Approval Gate Checklist

**Awaiting Explicit User Approval Before Executing Production SQL:**

1. Confirm **Core Scope** (`6` onboarded/test FPCs + `6` invitations + `6` `FpcAdmin` memberships + connected data, **preserving** `Tata Steel Foundation` + `4` `TsfAdmin` memberships + all `9` users).
2. Confirm whether to also include the **Optional Orphan Cleanup** (`194` extinct-FPC `audit_logs` + `15` historical `FpcInvitation` `email_outbox` + `15` `email_delivery_attempts`).
3. Note whether after cleanup you want `/admin/onboard` and `/admin/fpcs` left as-is (showing `Tata Steel Foundation`) or filtered later via code so only non-platform FPCs appear.

---

## 12. Post-Execution Results & Verification

- **Approval Status:** **APPROVED FOR CORE SCOPE ONLY** (user explicitly approved removal of the 6 target FPCs + connected records, preserving `Tata Steel Foundation`, 4 `TsfAdmin` memberships, all 9 `users`, shared master data, 194 historical `audit_logs`, and 15 historical `FpcInvitation` `email_outbox` + delivery attempts).
- **Execution Window (UTC):** `2026-12-17T11:43:25.1567002Z` to `2026-12-17T11:43:25.8684056Z` (`BEGIN -> DO -> COMMIT`, exit code `0`).
- **Deleted FPC IDs (`6`):**
  - `01a23ba9-b5c0-768a-8f6a-614a68d4e4d4` (`ANNAS Foods and Agro`)
  - `01a27e75-dd73-708f-914a-fa4b1416b5fc` (`Ual Baha Farmer Producer Company Limited`)
  - `01a28228-98fe-70d4-98be-a00cf11619cd` (`Testing_FPC`)
  - `01a282a7-329b-72cb-b60f-ff752774dccb` (`Testing_Email_Invite`)
  - `01a283c1-95b9-7794-aaa5-eb84ac0620b9` (`Testing_Revoke`)
  - `01a283c2-bf1f-787b-ad1a-7cdd72290de5` (`Testing_After_Revoke`)

### 12.1 Actual Before-and-After Row Counts (`fpc_management_prd`)

| Table | Before | After | Delta | Status |
|---|---:|---:|---:|---|
| `fpcs` | 7 | **1** | -6 | Only `Tata Steel Foundation` (`01a1c4bc-13fc-79fb-9055-32fbea45a669`) remains |
| `fpc_invitations` | 6 | **0** | -6 | All 6 target invitations removed |
| `user_fpc_memberships` | 10 | **4** | -6 | All 4 active `TsfAdmin` memberships preserved |
| `users` | 9 | **9** | **0** | **100% preserved** |
| `roles` | 7 | **7** | 0 | **100% preserved** |
| `refresh_tokens` / `password_reset_tokens` / `two_factor_tokens` | 177 / 8 / 3 | **177 / 8 / 3** | 0 | **100% preserved** |
| `fpc_documents` | 8 | **0** | -8 | Deleted cleanly (`8` DB rows; external Cloudinary blobs orphaned) |
| `fpc_persons` | 7 | **0** | -7 | Deleted cleanly |
| `fpc_business_activities` / `fpc_commodities` | 2 / 4 | **0 / 0** | -2 / -4 | Deleted cleanly |
| `fpc_farmer_sequences` / `fpc_partner_sequences` | 1 / 3 | **0 / 0** | -1 / -3 | Deleted cleanly |
| `approval_histories` | 15 | **0** | -15 | Deleted cleanly |
| `farmers` / `farmer_bank_accounts` | 7 / 5 | **0 / 0** | -7 / -5 | Deleted cleanly |
| `farmer_surveys` / `farmer_survey_extensions` | 9 / 18 | **0 / 0** | -9 / -18 | Deleted cleanly |
| `farmer_allied_activities` / `farmer_aquaculture_ponds` / `farmer_crops` / `farmer_land_irrigations` / `farmer_livestocks` / `farmer_plantations` / `farmer_produce_details` | 3 / 2 / 10 / 7 / 9 / 2 / 2 | **All 0** | -35 | Deleted cleanly |
| `shareholders` / `shareholder_nominees` / `share_capital_subscriptions` / `shareholder_payments` | 2 / 3 / 2 / 2 | **All 0** | -9 | Deleted cleanly |
| `business_partners` / `business_partner_roles` / `business_partner_bank_accounts` | 1 / 2 / 1 | **All 0** | -4 | Deleted cleanly |
| `buyers` / `suppliers` / `stores` | 1 / 1 / 1 | **All 0** | -3 | Deleted cleanly |
| `idempotency_records` / `invalidation_outbox` | 2 / 12 | **0 / 0** | -2 / -12 | Deleted cleanly |
| `audit_logs` | 3,568 | **3,234** | -334 | `3,033` global (`0000...`) + `7` TSF + `194` historical preserved |
| `email_outbox` | 78 | **72** | -6 | `15` historical `FpcInvitation` + `8` `PasswordResetToken` + `49` `TwoFactorToken` preserved |
| `email_delivery_attempts` | 87 | **73** | -14 | Cascaded cleanly for deleted 6 invitations; `15` historical attempts preserved |
| Global Master (`sectors` / `business_activities` / `commodities` / `sector_commodities` / `business_activity_commodities`) | 20 / 40 / 134 / 163 / 153 | **Unchanged** | 0 | **100% preserved** |
| LGD Master (`lgd_states` / `lgd_districts` / `lgd_villages` / `lgd_import_runs`) | 5 / 151 / 219,863 / 7 | **Unchanged** | 0 | **100% preserved** |

### 12.2 Referential Integrity, RLS & Production API Verification

- **Referential Integrity:** Verified `dangling_membership_fks = 0` and all 203 FK constraints active and satisfied without disabling any constraints.
- **PostgreSQL RLS Verification:** `rls_enabled_forced_tables = 37` (`relrowsecurity = true` and `relforcerowsecurity = true` on all 37 tenant tables; RLS remained enabled throughout cleanup).
- **Public Production API Verification (Post-Cleanup):**
  - `GET https://fpc-rosy.vercel.app/api/v1/locations/states` -> **HTTP 200 OK** (returned all 5 states).
  - `GET https://fpc-rosy.vercel.app/api/v1/catalog/fpc-business-activities` -> **HTTP 200 OK** (returned global master catalog `sectors` / activities).
- **Authenticated Production Application Verification (`https://fpc-rosy.vercel.app/admin/onboard`):**
  - Browser session navigated to `https://fpc-rosy.vercel.app/admin/onboard`, `GET /api/v1/auth/me` returned **HTTP 401**, and the app cleanly redirected to `https://fpc-rosy.vercel.app/login`.
  - **Paused awaiting user sign-in (`BLOCKED / AUTH_REQUIRED`)** to verify TSF Admin login, empty onboarding/FPC listings, search, filters, pagination, dashboard, and invite modal in the live authenticated UI.
- **Remaining / Advisory Notes:**
  - `8` deleted `fpc_documents` database records (`ANNAS Foods and Agro`) leave their remote Cloudinary media blobs unreferenced (DB clean; external Cloudinary storage untouched).
  - Preserved `FpcAdmin` user records (`5` users previously tied only to the `6` removed FPCs) remain in `users` without active FPC memberships until re-invited or assigned to a new FPC.
