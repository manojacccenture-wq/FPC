# FPC — Post-Registration Organization Profile Management Implementation Plan (v2)

**Status:** **Architecture & Implementation Plan v2 — NOT implemented.** Zero source code, APIs, database schemas, migrations, or PostgreSQL records were modified.
**Updated:** `2026-12-19` — revised completely against all **10 finalized business decisions (`OQ-FPC-01` – `OQ-FPC-10`)**.
**Environment Scope:** Local development only (`D:\Manoj_Space\projects\FPC`, `D:\Manoj_Space\projects\FPC Backend`, PostgreSQL `fpc_management_dev`). Zero production changes or deployments.

> **Finalized Governing Principle:** *Initial Registration is a one-time onboarding process. Organization Profile Management is an ongoing responsibility of the FPC Admin. **All authorized profile changes are applied directly, validated, encrypted where sensitive, audited, and communicated to TSF Admin via notifications — with NO mandatory TSF reapproval.***
> Initial FPC registration approval (`Draft -> Submitted -> Approved/Rejected` via `approval_histories`) remains **100% unchanged**.

---

## 1. Updated Business Requirements Document (`OQ-FPC-01` – `OQ-FPC-10` — All Finalized)

| ID | Finalized Decision | Exact Requirement & Impact |
|---|---|---|
| **OQ-FPC-01** | **All profile changes applied directly** | Authorized FPC Admin edits (basic, contact, address, legal/tax, licenses, directors, chairman, bank accounts, documents, business activities, commodities) apply **directly** without mandatory TSF approval. Full validation, authorization, encryption, supporting document rules, `audit_logs`, and TSF notifications still apply. |
| **OQ-FPC-02** | **Direct director lifecycle management** | FPC Admin can add, edit, resign/cease, change Chairman, and update designations directly with supporting documents (Board Resolution / appointment / resignation). Never physically delete former directors; preserve history & KYC docs; single active Chairman atomically; preserve designation history. Uses relational `fpc_directors`. |
| **OQ-FPC-03** | **Immediate statutory document version activation** | New versions of MOA, AOA, COI, ROC filings, statutory licenses, and other docs become **active & latest immediately** on upload (never overwriting prior versions). Reuses `FpcDocumentService`. UI must clearly note that upload activation ≠ legal/statutory certification. TSF Admin is notified. |
| **OQ-FPC-04** | **Immutable Original Snapshot vs. Live Current Profile** | **A. Original Registration Snapshot:** `fpcs.registration_data` stays **immutable** after submission/approval (read-only on `/fpc/register`, preserving original `Approved` status & `8/8` onboarding state). **B. Current Organization Profile:** Maintained independently via `fpcs` live scalar columns + `fpc_directors` + `fpc_bank_accounts` + latest `fpc_documents` + `fpc_business_activities` + `fpc_commodities`. |
| **OQ-FPC-05** | **Configurable minimum active directors** | Centralized configuration setting (never hardcoded across services/UI). Validate active director count before resignation/cessation (block if below configured minimum) and ensure at least one active Chairman exists. Managed by authorized admin role. |
| **OQ-FPC-06** | **Dedicated encrypted `fpc_bank_accounts` table** | Replace exclusive reliance on plaintext `fpcs.bank_*` and `step3.bankAccounts` JSONB with relational `fpc_bank_accounts` reusing `IPiiEncryptionService` (`AesGcmPiiEncryptionService`, AES-256-GCM + AAD + HMAC-SHA256 blind index + key version + last4). Supports multiple accounts, primary designation, bank proof upload, verification status, archival (no overwrite). Live DB verified: **10 existing FPCs currently store plaintext 9–18 digit bank numbers** — backfill encrypts them cleanly. |
| **OQ-FPC-07** | **Separate Dashboard Navigation (Option B)** | New route `/fpc/organization/profile` (**8 tabs**). On `/fpc/dashboard`: rename `Edit Details` → **`Manage Profile`** (`/fpc/organization/profile`), rename `Open Registration Form` → **`View Original Registration`** (`/fpc/register`, strictly read-only, `Save & Exit` hidden/disabled). Sidebar `Organization` group: `Dashboard`, `Organization Profile`, `Statutory Registration`. |
| **OQ-FPC-08** | **TSF Admin notification without reapproval** | Remove mandatory `Pending -> Approved/Rejected` profile-change queue. Notify TSF Admin reliably for every relevant direct change (idempotent, deduplicated on retries) so TSF Admin can inspect before/after diffs & supporting documents without blocking FPC Admin. |
| **OQ-FPC-09** | **Pending request withdrawal (conditional)** | Ordinary profile updates apply immediately and do **not** create pending approval requests — therefore **`fpc_profile_change_requests` is REMOVED from the core design**. Withdrawal applies only to optional asynchronous/verification workflows that genuinely have a `Pending` state (e.g., optional bank verification withdrawal before completion, recording actor, timestamp, and reason). |
| **OQ-FPC-10** | **Masked sensitive info + audited reveal (Option B)** | Director PAN, Director Aadhaar, Bank Account Number, and other sensitive KYC are masked by default using `PiiMaskingExtensions` (`MaskPan`, `MaskAadhaar`, `MaskBankAccount`). Full reveal restricted to authorized callers (`Permissions.Pii.Reveal` + `[PiiRevealRateLimit]`), audited via `IPiiRevealAuditService` → `audit_logs`, never exposed in normal list/history APIs, logs, errors, or notifications. |

---

## 2. Finalized Architecture Diagram & Changes vs. v1 Plan

### 2.1 Changes from v1 (Approval-Gated) to v2 (Direct Update + Notify)

| v1 Proposal | v2 Finalized Decision | Why |
|---|---|---|
| Split Direct vs. TSF Approval-Gated updates | **All authorized updates are Direct Updates** | `OQ-FPC-01`, `OQ-FPC-02`, `OQ-FPC-03` |
| `fpc_profile_change_requests` approval queue table | **REMOVED (not created!)** | Zero mandatory approval queue needed (`OQ-FPC-08`, `OQ-FPC-09`). `audit_logs` stores full diffs; `system_notifications` stores lightweight TSF bell/feed inbox items. |
| `POST .../change-requests/{id}/approve` & `/reject` | **REMOVED** | No reapproval workflow for post-registration edits. |
| Existing `POST /fpcs/{id}/approve` & `/reject` (initial registration) | **KEPT 100% UNCHANGED** | Initial onboarding approval lifecycle (`approval_histories`) stays intact. |
| `fpcs.bank_account_number` plaintext / JSONB | **Replaced as live source by encrypted `fpc_bank_accounts`** | `OQ-FPC-06` + verified live DB plaintext finding. |
| `fpcs.registration_data` updated after approval | **Locked IMMUTABLE after submission/approval** | `OQ-FPC-04` original snapshot vs live profile separation. |

### 2.2 Target Architecture Flow

```text
[INITIAL ONBOARDING — ONE-TIME, UNCHANGED]
/fpc/register (Draft) ─PATCH /draft─▶ fpcs.registration_data (JSONB)
        └─POST /submit-registration─▶ Status = Submitted ─TSF Approve/Reject─▶ approval_histories
                                              └─Status = Approved (8/8, snapshot FROZEN IMMUTABLE!)

[SECURITY FIX]
PATCH /api/v1/fpcs/{id}/draft ──▶ 409 Conflict when Status is Submitted or Approved
/fpc/register (when Approved/Submitted) ──▶ Read-Only, "Save & Exit" hidden/disabled

[POST-REGISTRATION PROFILE MANAGEMENT — ONGOING, DIRECT, AUDITED, NOTIFIED]
FPC Admin ─▶ /fpc/organization/profile (8 Tabs, reuses Step 1–7 forms)
        │
        ├── Basic / Contact / Address / Legal / Licenses ─▶ PUT /profile/* ─▶ fpcs (live scalar cols)
        ├── Board of Directors / Chairperson ─────────────▶ /directors/* ───▶ fpc_directors + fpc_director_designation_histories
        ├── Bank Accounts (encrypted AES-256-GCM) ────────▶ /bank-accounts/* ▶ fpc_bank_accounts (via IPiiEncryptionService)
        ├── Statutory Documents (MOA/AOA/COI/ROC/Lic.) ───▶ POST /documents/versions ▶ fpc_documents (existing FpcDocumentService)
        └── Activities & Commodities ─────────────────────▶ PUT /profile/activities  ▶ fpc_business_activities + fpc_commodities (Step7CatalogService)
                        │
                        ├── [SAME DB TX] AuditableEntityInterceptor ──▶ audit_logs (masked PII diffs)
                        └── [SAME DB TX] INotificationService ────────▶ system_notifications (+ optional email_outbox via IEmailService)
                                                                              │
                                                                              ▼
                                                        TSF Admin Bell / Feed & Audit View
                                                        (Read-only monitoring — ZERO approval block!)
```

---

## 3. Revised Database Schema & Migration Plan (Local `fpc_management_dev`)

### 3.1 Existing Tables Reused (Zero Duplicates Created!)

| Existing Table | Status / RLS | Reused For |
|---|---|---|
| `fpcs` | Existing (`32` rows: `7` Draft, `6` Submitted, `14` Approved, `5` Rejected; root table) | Live scalar org profile (`name`, `cin`, `pan`, `tan`, `gstin`, `registration_date`, LGD codes, address, email, mobile, capital, share policy) + **frozen immutable** `registration_data` snapshot post-approval. |
| `fpc_documents` | Existing (`92` rows, `56` versioned, `22` director-scoped; **RLS `true`**) | All statutory doc versions, `director_key` KYC docs, appointment/resignation letters, bank proof (`BankProof`), address proof (`AddressProof`), `is_latest`, `superseded_at_utc`. |
| `fpc_business_activities` | Existing (`12` rows; **RLS `true`**) | Live FPC business activities (synced via `Step7CatalogService`). |
| `fpc_commodities` | Existing (`10` rows; **RLS `true`**) | Live FPC commodities (synced via `Step7CatalogService`). |
| `approval_histories` | Existing (`30` rows; **RLS `true`**) | **Unchanged** — strictly initial FPC registration & other existing approval workflows (Farmers/Shareholders/Procurement). |
| `audit_logs` | Existing (`14,738` rows; **RLS `true`**) | All direct profile, director, bank, document, and PII reveal audit records (`old_values_json`, `new_values_json`, `changed_columns`, `user_id`, `correlation_id`). |
| `email_outbox` | Existing (`147` rows) | Optional reliable email notifications to TSF Admin via existing `IEmailService` / Hangfire. |
| `outbox_messages` | Existing (`0` rows) | Generic domain outbox (not a read/unread inbox for UI; see §3.2 #4 justification). |
| `pii_rate_limit_events` | Existing (`12` rows) | Distributed rate limiting for PII reveal (`ValkeyPiiRateLimiter` / `PiiRevealRateLimitFilter`). |

### 3.2 Proposed New Tables (4 Justified Tables — All With `fpc_id`, Soft-Delete Audit, `xmin` Concurrency, and RLS!)

1. **`fpc_directors`** — *Required because directors currently exist only inside `fpcs.registration_data` JSONB; no relational table exists (`fpc_persons` is strictly Farmers/Shareholders/FarmerBankAccounts).*
   - Columns: `id uuid PK`, `fpc_id uuid FK -> fpcs (Restrict)`, `director_key varchar(80)` (UNIQUE filtered `(fpc_id, director_key)`), `full_name varchar(150)`, `din varchar(16)`, `pan_encrypted text NULL`, `pan_key_version varchar(16) NULL`, `pan_hash varchar(64) NULL`, `pan_last_four varchar(4) NULL`, `aadhaar_encrypted text NULL`, `aadhaar_key_version varchar(16) NULL`, `aadhaar_hash varchar(64) NULL`, `aadhaar_last_four varchar(4) NULL`, `designation varchar(50)`, `is_chairperson bool NOT NULL DEFAULT false`, `gender varchar(20)`, `date_of_birth date NULL`, `mobile_number varchar(16)`, `email varchar(254) NULL`, `social_category varchar(30) NULL`, `appointment_date date NOT NULL`, `cessation_date date NULL`, `cessation_reason varchar(500) NULL`, `status varchar(20) NOT NULL` (`Active|Resigned|Ceased|Removed`), `appointment_document_id uuid NULL FK -> fpc_documents (SetNull)`, `cessation_document_id uuid NULL FK -> fpc_documents (SetNull)`, `photograph_document_id uuid NULL`, audit + soft-delete fields.
   - Constraints: `CHECK (status IN ('Active','Resigned','Ceased','Removed'))`, `CHECK (cessation_date IS NULL OR cessation_date >= appointment_date)`, filtered unique index **`ux_fpc_directors_one_active_chairperson`** `(fpc_id) WHERE is_chairperson = true AND status = 'Active' AND is_deleted = false`.
2. **`fpc_director_designation_histories`** — *Required to preserve every Chairperson / MD / office-bearer tenure period cleanly without overwriting past designations (`OQ-FPC-02`).*
   - Columns: `id uuid PK`, `fpc_id uuid`, `fpc_director_id uuid FK -> fpc_directors (Restrict)`, `designation varchar(50)`, `is_chairperson bool`, `effective_from date NOT NULL`, `effective_to date NULL`, `resolution_document_id uuid NULL FK -> fpc_documents (SetNull)`, `remarks varchar(500) NULL`, `recorded_by_user_id uuid`, `created_at_utc`.
3. **`fpc_bank_accounts`** — *Required by finalized **`OQ-FPC-06`** because live DB currently stores **10 plaintext `bank_account_number` values** on `fpcs` + JSONB array `step3.bankAccounts`.*
   - Mirrors **`BusinessPartnerBankAccount`** AES-256-GCM pattern: `id uuid PK`, `fpc_id uuid FK -> fpcs (Restrict)`, `account_holder_name varchar(200)`, `bank_name varchar(150)`, `account_number_encrypted text NOT NULL`, `account_number_key_version varchar(16) NOT NULL`, `account_number_hash varchar(64) NOT NULL`, `account_number_last_four varchar(4) NOT NULL`, `ifsc_code varchar(11)` (`CHECK ^[A-Z]{4}0[A-Z0-9]{6}$`), `branch_name varchar(150) NULL`, `account_type varchar(30) NULL`, `is_primary bool NOT NULL`, `verification_status varchar(20)` (`Pending|Verified|Rejected`), `proof_document_id uuid NULL FK -> fpc_documents (SetNull)`, `is_active bool NOT NULL DEFAULT true`, `archived_at_utc timestamptz NULL`, `archive_reason varchar(500) NULL`, audit + soft-delete fields.
   - Constraints: filtered UQ **`ux_fpc_bank_accounts_one_primary`** `(fpc_id) WHERE is_primary = true AND is_active = true AND is_deleted = false`, filtered UQ `(fpc_id, account_number_hash) WHERE is_deleted = false`.
4. **`system_notifications`** — *Justified because **zero** in-app notification table exists today (`email_outbox` handles SMTP only; `outbox_messages` is a worker queue with no read/unread user state, target URL, or bell UI).*
   - Columns: `id uuid PK`, `fpc_id uuid NULL` (owning FPC of the change), `recipient_role varchar(30)` (`TsfAdmin` | `FpcAdmin`), `recipient_user_id uuid NULL` (optional per-user scoping), `event_type varchar(80)` (e.g., `FPC_PROFILE_UPDATED`, `FPC_DIRECTOR_ADDED`, `FPC_DIRECTOR_RESIGNED`, `FPC_CHAIRPERSON_CHANGED`, `FPC_BANK_CHANGED`, `FPC_DOCUMENT_AMENDED`), `title varchar(200)`, `summary varchar(500)` (**zero PII/plaintext numbers!**), `reference_entity_type varchar(60)`, `reference_entity_id uuid`, `target_url varchar(300)`, `correlation_id varchar(64)`, `idempotency_key varchar(120) NULL`, `is_read bool NOT NULL DEFAULT false`, `read_at_utc timestamptz NULL`, `read_by_user_id uuid NULL`, `created_at_utc timestamptz NOT NULL`.
   - Unique filtered index `(event_type, idempotency_key) WHERE idempotency_key IS NOT NULL` prevents duplicate notifications on retried requests!
   - RLS: TSF Admins read all `TsfAdmin` notifications; FPC Admins read only their own `fpc_id` notifications.
5. **Centralized Configurable Settings (`OQ-FPC-05` Minimum Active Directors):**
   - Small **`platform_settings`** key-value table (or `appsettings.json` options class `FpcGovernanceOptions` + optional DB override table `platform_settings(key PK, value_json, description, updated_by_user_id, updated_at_utc)` if runtime admin editing is desired — **recommended:** options + DB-backed `platform_settings` row `min_active_fpc_directors` managed solely by `TsfAdmin` via `Permissions.TsfAdmin.ManageFpc`!).
6. **Table Explicitly NOT Created:** `fpc_profile_change_requests` is **NOT** needed and **removed** under `OQ-FPC-01` / `OQ-FPC-08` / `OQ-FPC-09`.

### 3.3 Controlled Backfill Migration Strategy (Local Dev Only)
- Verified live JSONB shapes in `fpc_management_dev`: **`10` FPCs use `step4.directors`**, **`6` legacy FPCs use flat root `directors`**; **`10` FPCs have plaintext 9–18 digit `fpcs.bank_account_number`**.
- **Two-step safe backfill (run in local dev migration / idempotent startup data migrator using `IPiiEncryptionService`):**
  1. Parse both `registration_data->'step4'->'directors'` AND flat `registration_data->'directors'` defensively; insert into `fpc_directors` preserving exact `directorKey`, setting `is_chairperson = (designation = 'Chairperson')` (ensuring at most one active chairperson per FPC), seeding initial `fpc_director_designation_histories` rows.
  2. Read `fpcs.bank_*` + `registration_data->'step3'->'bankAccounts'`, encrypt each account number with `IPiiEncryptionService.Encrypt(acct, fpcId, bankId, "FPC_BANK_ACCOUNT")` + `ComputeBlindIndex` + `LastFour`, insert into `fpc_bank_accounts`, marking the primary match `is_primary = true`. **Never store encryption keys in PostgreSQL!**
  3. **Preserve `fpcs.registration_data` untouched** as the immutable initial onboarding snapshot.
  4. **Never wipe `fpcs.bank_*` columns in the same migration** — keep them read-only/deprecated until verified (clearing plaintext only in a follow-up hardening migration after owner confirmation!).

---

## 4. Revised API Endpoint List (Explicit Authorization Declarations)

All routes under `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` with explicit `[RequirePermission(...)]` (zero anonymous endpoints):

| # | Method & Route | Purpose | Permission / Scope | State |
|---|---|---|---|---|
| 1 | `PATCH /api/v1/fpcs/{id}/draft` | **Security Fix:** Return `409 Conflict` if `Status` is `Submitted` or `Approved` | `Permissions.Fpc.Update` | **Harden existing** |
| 2 | `GET /api/v1/fpcs/{id}/profile` | Current aggregated profile (org details, primary masked bank, active/former director counts, doc count, last updated) | `Permissions.Fpc.Read` + `[AllowCrossTenant]` | **New** |
| 3 | `GET /api/v1/fpcs/{id}/original-registration` | Read-only initial onboarding snapshot (`registration_data` frozen) | `Permissions.Fpc.Read` + `[AllowCrossTenant]` | **New** (or reuse `GET /details`) |
| 4 | `PUT /api/v1/fpcs/{id}/profile/basic` | Direct update basic/legal/tax/license details (audited + TSF notified) | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 5 | `PUT /api/v1/fpcs/{id}/profile/contact` | Direct update official email/mobile/phone | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 6 | `PUT /api/v1/fpcs/{id}/profile/address` | Direct update registered office address + LGD + GPS + optional `AddressProof` doc | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 7 | `PUT /api/v1/fpcs/{id}/profile/activities` | Direct update business activities & commodities (reuses `Step7CatalogService`) | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 8 | `GET /api/v1/fpcs/{id}/directors` | Paged/sorted active & former directors (masked PAN/Aadhaar/mobile, `ISortableQuery`) | `Permissions.Fpc.Read` + `[AllowCrossTenant]` | **New** |
| 9 | `POST /api/v1/fpcs/{id}/directors` | Add new director directly w/ appointment doc (`AuditLog` + TSF notification) | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 10 | `PUT /api/v1/fpcs/{id}/directors/{directorId}` | Edit existing director details directly | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 11 | `POST /api/v1/fpcs/{id}/directors/{directorId}/cessation` | Record resignation/cessation (validates configurable min active directors & active chairperson; NEVER deletes!) | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 12 | `POST /api/v1/fpcs/{id}/directors/chairperson` | Atomically swap active Chairperson + append `fpc_director_designation_histories` | `Permissions.Fpc.Update` (tenant-only) | **New** |
| 13 | `POST /api/v1/fpcs/{id}/directors/{directorId}/reveal` | Audited reveal of Director PAN/Aadhaar/Mobile (`[PiiRevealRateLimit]`) | `Permissions.Pii.Reveal` | **New** |
| 14 | `GET /api/v1/fpcs/{id}/bank-accounts` | List masked active + archived FPC bank accounts | `Permissions.Fpc.Read` + `[AllowCrossTenant]` | **New** |
| 15 | `POST /api/v1/fpcs/{id}/bank-accounts` | Add encrypted bank account (optional proof doc) | `Permissions.BankAccount.Manage` (tenant-only) | **New** |
| 16 | `PUT /api/v1/fpcs/{id}/bank-accounts/{bankId}` | Update bank account (re-encrypts, resets verification `Pending`) | `Permissions.BankAccount.Manage` (tenant-only) | **New** |
| 17 | `PATCH /api/v1/fpcs/{id}/bank-accounts/{bankId}/primary` | Set primary bank account atomically | `Permissions.BankAccount.Manage` (tenant-only) | **New** |
| 18 | `POST /api/v1/fpcs/{id}/bank-accounts/{bankId}/archive` | Archive/deactivate bank account (never deletes historical row) | `Permissions.BankAccount.Manage` (tenant-only) | **New** |
| 19 | `POST /api/v1/fpcs/{id}/bank-accounts/{bankId}/reveal` | Audited reveal of plaintext account number (`[PiiRevealRateLimit]`) | `Permissions.Pii.Reveal` | **New** |
| 20 | `POST /api/v1/fpcs/{id}/documents/versions` | **Existing** — immediate new active version + add TSF notification! | `Permissions.Fpc.Update` (tenant-only) | **Existing (add notify)** |
| 21 | `GET /api/v1/fpcs/{id}/profile/history` | Unified timeline (`audit_logs` masked diffs + `fpc_documents` versions + designation history, `ISortableQuery`) | `Permissions.Fpc.Read` + `[AllowCrossTenant]` | **New** |
| 22 | `GET /api/v1/notifications` | Paged notification feed (TSF Admin sees org-change notifications; read/unread filter) | `Permissions.TsfAdmin.CrossTenantRead` or `AuthenticatedOnly` scoped by role | **New** |
| 23 | `PATCH /api/v1/notifications/{notificationId}/read` | Mark notification read | Scoped to recipient role/user | **New** |
| 24 | `GET/PUT /api/v1/admin/settings/governance` | Read/update configurable `min_active_fpc_directors` (`OQ-FPC-05`) | `Permissions.TsfAdmin.ManageFpc` | **New** |
| 25 | `POST /api/v1/fpcs/{id}/approve` & `/reject` | **Existing initial registration approval — UNCHANGED** | `Permissions.TsfAdmin.ManageFpc` | **Existing (unchanged)** |

*(Update `AuthorizationIntentAuditTests.cs` pinned totals accurately upon implementation — never weaken policies!)*

---

## 5. Updated Frontend Routing & Component Structure (`D:\Manoj_Space\projects\FPC`)

- **Sidebar Navigation (`src/shared/layout/navigation.config.ts` — FPC Admin `Organization` group):**
  - `Dashboard` → `/fpc/dashboard`
  - `Organization Profile` → `/fpc/organization/profile` (**new**)
  - `Statutory Registration` → `/fpc/register` (read-only after approval)
- **Dashboard (`FpcAdminDashboardPage.tsx`):**
  - Rename `Edit Details` → **`Manage Profile`** (`/fpc/organization/profile`).
  - Rename `Open Registration Form` → **`View Original Registration`** (`/fpc/register`, strictly read-only).
  - Add compact summary indicators: `Last Profile Update`, `Active Directors`, `View Change History →`.
- **Original Registration (`FpcSelfRegistrationPage.tsx`):**
  - Hide/disable **`Save & Exit`** when `isSubmittedOrApproved` (`mode="readonly"`).
- **New Workspace (`src/features/fpc/profile/` + `/fpc/organization/profile` page using `ProfilePageLayout` + `ProfileTabs` synced to `?tab=`):**
  1. `Overview & Status` (`FpcProfileOverviewTab.tsx`) — live KPIs, Approved badge, read-only link to Original Registration, last updated metadata.
  2. `Basic, Contact & Address` (`FpcBasicContactAddressTab.tsx`) — reuses `FpcBasicDetailsForm` & `FpcAddressLocationForm` in direct-edit profile mode.
  3. `Legal, Tax & Licenses` (`FpcLegalLicensesTab.tsx`) — reuses `FpcLegalRegistrationForm` in direct-edit mode.
  4. `Board of Directors & Office Bearers` (`FpcDirectorsTab.tsx`) — active vs former director tabs, Add/Edit/Resign/Change Chairperson modals, masked PAN/Aadhaar/mobile + `PartnerRevealModal`-pattern reveal (`Permissions.Pii.Reveal`), designation history timeline.
  5. `Bank Accounts & Capital` (`FpcBankAccountsTab.tsx`) — multi-bank CRUD, primary selection, AES-masked account display + audited reveal, proof upload, archived bank accounts list.
  6. `Statutory Documents & Versions` (`FpcDocumentsTab.tsx`) — reuses `FpcLogoDocumentsForm` + **`DocumentVersionHistoryModal` with `canAmend={true}`** + disclaimer banner: *"Uploading a new version activates it immediately in the portal and does not constitute statutory approval or legal certification."*
  7. `Activities & Commodities` (`FpcActivitiesTab.tsx`) — reuses `FpcBusinessActivitiesForm` synced to relational tables.
  8. `Change History & Audit History` (`FpcChangeHistoryTab.tsx`) — unified masked-diff timeline (`Ledger`/activity table style, filters consolidated into typed `useState` object, zero unnecessary `useEffect`).
- **TSF Admin Visibility:** Add notification bell/drawer in `TsfAdminLayout` header + `/admin/notifications` view linking directly to target FPC profile/history tab (**monitoring only — zero Approve/Reject buttons**).

---

## 6. Director Lifecycle Design (`OQ-FPC-02` + `OQ-FPC-05`)

- Active & Former views separated via `status` (`Active` vs `Resigned | Ceased | Removed`).
- **Add Director:** generates UUID `directorKey` → attaches KYC docs (`dir:<key>:DirectorAadhaarCard`, `DirectorPanCard`, `DirectorVoterId`) + `DirectorAppointmentLetter` → inserts `fpc_directors` (`Active`) + `fpc_director_designation_histories` → writes `AuditLog` + TSF notification.
- **Edit Director:** updates permitted contact/profile/photo fields directly (re-encrypts PAN/Aadhaar if changed) → `AuditLog` + notification.
- **Resign / Cease Director:** transactional check `activeCount - 1 >= configuredMinActiveDirectors` (else `422 BELOW_MIN_ACTIVE_DIRECTORS`) AND cannot leave FPC with `0` active Chairperson (`422 CHAIRPERSON_REQUIRED_BEFORE_RESIGN` — prompt to assign new Chairperson first!) → sets `status = Resigned|Ceased`, `cessation_date`, `cessation_reason`, `cessation_document_id` → closes open `fpc_director_designation_histories.effective_to` → retains row & ALL `dir:<key>:*` documents permanently!
- **Change Chairperson:** single atomic transaction with advisory lock `fpc-directors:{fpcId:N}`: sets old Chairperson `is_chairperson = false` / closes history row → sets new active director `is_chairperson = true`, `designation = Chairperson` / inserts history row → `AuditLog` + TSF notification.

---

## 7. Bank Account Encryption & Migration Design (`OQ-FPC-06`)

- **Reuses `IPiiEncryptionService` (`AesGcmPiiEncryptionService`)** identically to `BusinessPartnerBankAccount`:
  - `Encrypt(acct, fpcId, bankId, "FPC_BANK_ACCOUNT")` → `CiphertextEnvelope` + `KeyVersion`
  - `ComputeBlindIndex(acct, fpcId, "FPC_BANK_ACCOUNT")` → `AccountNumberHash`
  - `AccountNumberLastFour = acct[^4..]` → API always returns `MaskBankAccount` (`XXXX XXXX 1234`).
  - Encryption keys reside strictly in external configuration (`Security:PiiEncryption:Keys`), **never in PostgreSQL**.
- **Multiple Accounts & Archival:** One `is_primary = true` active account enforced by DB filtered unique index `ux_fpc_bank_accounts_one_primary`. Replacing a bank archives the previous row (`is_active = false`, `archived_at_utc`, `archive_reason`) — never overwriting or hard-deleting.
- **Migration of Live Plaintext Data:** Idempotent backfill reads the **10** verified plaintext `fpcs.bank_account_number` rows (+ `step3.bankAccounts` JSONB entries), encrypts each with `IPiiEncryptionService`, and inserts into `fpc_bank_accounts`.

---

## 8. Original vs. Current Profile Snapshot Strategy (`OQ-FPC-04`)

- **Original Registration Snapshot:** `fpcs.registration_data` (`jsonb`) frozen read-only once `fpcs.status` becomes `Submitted` or `Approved`. Never modified by `/profile/*`, `/directors/*`, `/bank-accounts/*`, or `/documents/versions`. Served strictly read-only at `/fpc/register`.
- **Current Organization Profile:** Live truth composed from:
  - `fpcs` live scalar columns (basic, contact, legal/tax, address, LGD, capital)
  - `fpc_directors` + `fpc_director_designation_histories`
  - `fpc_bank_accounts`
  - Latest active `fpc_documents` (`is_latest = true`)
  - `fpc_business_activities` + `fpc_commodities`
- Changing any live record **never** modifies `fpcs.status` (`Approved`), `fpc_invitations.status`, or the `8/8` onboarding checklist!

---

## 9. TSF Notification Architecture (`OQ-FPC-08`)

- **Persistence:** Same PostgreSQL transaction that commits a direct profile/director/bank/document/activity change calls `INotificationService.NotifyTsfAdminsAsync(...)`, inserting one row into **`system_notifications`** with:
  - `event_type`, `fpc_id`, `title`, non-PII `summary` (e.g., *"Chairperson changed from X to Y"*, **never** PAN/Aadhaar/account digits!), `reference_entity_type`, `reference_entity_id`, `target_url` (`/admin/fpcs/{fpcId}?tab=history`), `correlation_id`, and **`idempotency_key`** (prevents duplicate alerts on retry!).
- **Optional Email Fan-out:** Enqueue summary email to existing `IEmailService` / `email_outbox` (Hangfire retry already exists!).
- **Monitoring Only:** Notification inbox shows `Unread` / `Read` status and deep-link to inspect audit diff & supporting doc — **zero Approve / Reject buttons**.

---

## 10. Audit History Architecture

- Reuses existing **`audit_logs`** (`AuditableEntityInterceptor` JSONB diffs) + **`fpc_documents`** version history + **`fpc_director_designation_histories`**.
- `GET /api/v1/fpcs/{id}/profile/history` merges these chronologically (paged via `ISortableQuery`), passes every `old_values_json` / `new_values_json` field through a **PII sanitizer/masker** (reusing `PiiMaskingExtensions` + `[AuditRedact]`) so plaintext PAN/Aadhaar/account numbers **never** appear in history responses!

---

## 11. PII Masking & Audited Reveal Design (`OQ-FPC-10`)

- **Default Display:**
  - Director PAN → `PiiMaskingExtensions.MaskPan` (e.g., `AB******4F`)
  - Director Aadhaar → `PiiMaskingExtensions.MaskAadhaarLastFour` (`XXXX XXXX 1234`)
  - Bank Account → `PiiMaskingExtensions.MaskBankAccount` (`XXXX XXXX 1234`)
  - Mobile / Email → `MaskPhoneNumber` / `MaskEmail` where masked in lists/history
- **Reveal Endpoints:** `POST .../directors/{directorId}/reveal` & `POST .../bank-accounts/{bankId}/reveal`:
  - Annotated `[RequirePermission(Permissions.Pii.Reveal)]` + **`[PiiRevealRateLimit]`** (reusing `ValkeyPiiRateLimiter` / `PiiRevealRateLimitFilter`).
  - Sets `Cache-Control: no-store, no-cache` & `Pragma: no-cache` (matching `BusinessPartnersController.cs` L99–100).
  - Enforces reason (3–300 chars) and logs reveal via `IPiiRevealAuditService.EnqueueRevealSuccess(...)` into `audit_logs`.
  - **Role Verification Gap Noted:** `DbInitializer.cs` grants `Permissions.Pii.Reveal` to `FpcAdmin`; `TsfAdmin` holds `Permissions.TsfAdmin.All` — confirm during implementation whether `TsfAdmin` should be allowed to reveal FPC director/bank PII or strictly restricted (`OQ-FPC-11` below).

---

## 12. Revised Implementation Phases

| Phase | Scope | Exit Criteria |
|---|---|---|
| **P0** | Owner sign-off on v2 plan & 2–3 minor remaining technical questions (§14) | Explicit go-ahead |
| **P1** | **Security Fix:** Guard `SaveDraftAsync` (`409` on `Submitted`/`Approved`) + hide/disable `Save & Exit` in `readonly` mode on `/fpc/register` | Unit + integration + UI tests pass |
| **P2** | **DB Migration (local only):** `fpc_directors`, `fpc_director_designation_histories`, `fpc_bank_accounts`, `system_notifications`, `platform_settings` (`min_active_fpc_directors`) + RLS + safe backfill handling both JSONB shapes & encrypting the 10 plaintext bank accounts | SQL script reviewed; `fpc_management_dev` migrated; `registration_data` untouched |
| **P3** | **Backend Services & APIs:** `IFpcProfileManagementService`, director lifecycle, encrypted bank CRUD, immediate document version notify hook, `Step7CatalogService` reuse, `INotificationService`, masked `GET /profile/history`, PII reveal endpoints, `AuthorizationIntentAuditTests` updated counts | All backend unit, integration, RLS & auth tests pass |
| **P4** | **Frontend Workspace:** `/fpc/organization/profile` (8 tabs reusing Steps 1–7 forms, `canAmend=true` on `DocumentVersionHistoryModal`), Dashboard UX rename (`Manage Profile` / `View Original Registration`), sidebar update, masked PII reveal modals | Vitest RTL/MSW, `npm run lint`, `npm run build` pass |
| **P5** | **TSF Admin Visibility & E2E:** Notification bell/page + FPC change history view (no approve/reject buttons) + execute all **25** mandatory tests | 25/25 pass locally; existing modules regression-free |

---

## 13. Updated Test Plan (Mapping All 25 Mandatory Requirements)

1. Direct update on `Approved` FPC succeeds without TSF approval (`PUT /profile/*`).
2. Every direct update writes `audit_logs` (`old_values_json` / `new_values_json` / `user_id` / `correlation_id`).
3. Every relevant change inserts idempotent `system_notifications` row for `TsfAdmin` (zero duplicates on retry).
4. Profile updates keep `fpcs.status = Approved` and `8/8` onboarding state untouched.
5. `fpcs.registration_data` remains byte-for-byte immutable after approval.
6. `GET /fpcs/{id}/profile` returns latest live values across scalar + relational tables.
7. Add director (`POST /directors`) succeeds with appointment doc & creates `fpc_directors` row.
8. Edit director (`PUT /directors/{id}`) updates live row & audits diff.
9. Record director resignation (`POST /directors/{id}/cessation`) marks `Resigned` with date/reason/doc.
10. Former director row and `dir:<key>:*` documents remain permanently accessible.
11. Change Chairperson (`POST /directors/chairperson`) swaps atomically & records `fpc_director_designation_histories`.
12. DB unique index `ux_fpc_directors_one_active_chairperson` enforces at most one active Chairperson.
13. Resigning below configurable `min_active_fpc_directors` returns `422 BELOW_MIN_ACTIVE_DIRECTORS`.
14. Multiple bank accounts supported per FPC with single `is_primary = true`.
15. Bank account numbers encrypted via `AesGcmPiiEncryptionService` at rest; API returns masked `XXXX XXXX 1234`.
16. Previous/replaced bank accounts archived (`is_active = false`), never overwritten.
17. New statutory document versions (`POST /documents/versions`) become `is_latest = true` immediately + notify TSF.
18. Prior `Superseded` document versions remain downloadable via `GET /documents/history`.
19. Unauthorized users receive `403` attempting PAN/Aadhaar/bank reveal.
20. Authorized reveals log via `IPiiRevealAuditService` and enforce `[PiiRevealRateLimit]`.
21. Cross-tenant `FpcAdmin` receives `403` attempting to read/update another FPC; RLS blocks direct DB leak.
22. `PATCH /api/v1/fpcs/{id}/draft` returns `409 Conflict` for `Submitted` and `Approved` FPCs.
23. `/fpc/register` renders strictly read-only with `Save & Exit` hidden/disabled after submission/approval.
24. TSF notifications contain zero approval gates/buttons; changes are already live.
25. Existing initial registration flow (`Draft -> Submitted -> Approved/Rejected` via `approval_histories`) continues working 100% unchanged.

---

## 14. Remaining Technical / Business Questions (Before P1 Coding)

1. **`OQ-FPC-11` — Initial Default Value for `min_active_fpc_directors`:** What numeric default should be seeded in `platform_settings` on local dev (e.g., `1` for testing, `3`, or `5` per Companies Act Producer Company rules)?
2. **`OQ-FPC-12` — `TsfAdmin` PII Reveal Access:** Should `TsfAdmin` be allowed to use audited `Pii.Reveal` on FPC director PAN/Aadhaar and `fpc_bank_accounts`, or strictly see masked values only?
3. **`OQ-FPC-13` — Legacy `fpcs.bank_account_number` Cleanup Timing:** Confirm keeping legacy plaintext `fpcs.bank_*` columns temporarily read-only during P2 backfill and clearing/dropping them only in a separate verified hardening migration after testing.
4. **`OQ-FPC-14` — Optional Email Fan-Out for TSF Notifications:** Should every direct profile edit send an email via existing `email_outbox` in addition to the in-app `system_notifications` bell, or in-app bell only by default (with email only for sensitive events like Bank/Chairperson/COI)?
