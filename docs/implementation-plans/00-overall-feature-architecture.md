# 00 — Overall Feature Architecture (FPC Platform)

**Status:** Analysis v2 — planning only. No source code, API, schema or migration was changed.
**Integration authority:** `05-master-feature-integration-and-implementation-blueprint.md` (v1, 2026-12-14). Where this document differs on ownership, sequencing or cross-feature contracts, `05` wins; the 27-feature inventory and risk register here remain the summary of record. Corrections found while writing `05` are listed in its §15.4 (`X-01`–`X-10`); none of them changes a feature's requirements.
**Sources analysed**

1. `C:\Users\LHS\Downloads\Feature Documentation.docx` — read in full (4,723 text lines, 651 headings, 111 tables, 1 embedded chart image). It documents **5 business flows / 26 screens**.
2. Ten Produce Purchase reference screens (Enter produce, Review, PO Created modal, Approval queue, Farmer individual overview, Farmer transactions, Farmer account ledger, Withdrawal history, New withdrawal, Bank account details).
3. Three Buyer Buy Commodity reference screens (Enter produce sale, Review buyer order, PO Created document).
4. Frontend `D:\Manoj_Space\projects\FPC` and backend `D:\Manoj_Space\projects\FPC Backend` (source-verified).

**v6 note (2026-12-14):** added a pointer to `05` as the integration authority. No conclusion in §1–§14 was changed; the phase order in §7 is consistent with `05` §12 (engines → Flow 01 → Flow 03 → Flow 05 → Flow 02 → Flow 04).
**v2 change log:** added the Buyer Buy Commodity (F12–F14) addendum in §11 and its reuse/divergence comparison with Produce Purchase; no v1 conclusion was removed or reversed.
**v3 change log:** added the Farmer Order Products (F20–F22) addendum in §12 — screen status, what the platform already has, what this flow adds to the shared layer, the four-way reuse/divergence comparison, and four new risks. No earlier conclusion was removed or reversed.
**v5 change log (audit):** cross-feature audit completed — see `02-cross-feature-architecture-audit.md`, `03-cross-feature-reusable-components-matrix.md`, `04-implementation-plan-audit-report.md`. Correction applied here: the shared stock ledger/balance tables are generalised to serve **both** produce and input stock (A-01/A-09), and the party ledger is unified (A-02). §14 records the audit summary and readiness. No requirement was removed.
**v4 change log:** added the Supplier Management (F23–F27) addendum in §13 — the source-verified Business Partner role model, what must be extended vs created, the payable-side ledger design, and six new risks. The plan folder for this flow is `features/supplier-details/` because it was requested at that exact path; its scope is all five Supplier Management screens, with Supplier Details as the first.

**Terminology note:** the document is inconsistent about flow numbering. Flow 04 §10 renumbers the flows (Flow 02 = Farmer Order Products, Flow 03 = Buyer Buy Commodity, Flow 04 = Order Stock from Supplier), contradicting the document's own section order. This plan uses the **section order** of the document:

| Ref | Flow | Document sections | Screens |
|---|---|---|---|
| Flow 01 | Farmer Produce Purchase (FPC buys produce from farmer) | §1–§17 | 10 |
| Flow 02 | Buyer Buy Commodity (FPC sells produce to buyer) | §1–§14 | 3 |
| Flow 03 | Order Stock from Supplier (FPC buys inputs) | §1–§15 | 5 |
| Flow 04 | Farmer Order Products (farmer buys inputs from FPC) | §1–§12 | 3 |
| Flow 05 | Supplier Management (profile, ledger, banking, statement) | §1–§7 | 5 |

---

## 1. Complete feature inventory

IDs are stable and are used by every other document in this folder. `PC` = Produce Purchase (the first feature to be built).

| ID | Feature | Purpose | Primary screen(s) | Doc |
|---|---|---|---|---|
| **F01** | Procurement purchase entry | Record produce received from a registered farmer; compute payable; choose settlement method | Enter produce purchase | F01 §1 |
| **F02** | Purchase review & submit | Verify then submit → pending-approval voucher with unique reference | Review produce purchase | F01 §2 |
| **F03** | Purchase document / receipt | Printable + downloadable purchase document bound to the voucher | PO Created modal | F01 §3 |
| **F04** | Purchase approval queue | Approver work queue; approve/reject each voucher once | Purchase approvals | F01 §4 |
| **F05** | Approval posting | Atomic, idempotent stock posting + farmer settlement + status | (no screen) | F01 §4.5–4.7, §12.4–12.5 |
| **F06** | Farmer individual overview | Read-only farmer profile & registration evidence | Farmer individual overview | F01 §5 |
| **F07** | Farmer transactions | Purchase history, KPI cards, monthly trend, settlement progress, wallet summary | Farmer transactions | F01 §6 |
| **F08** | Farmer account ledger | Chronological statement with running balance + date filters | Farmer account ledger | F01 §7 |
| **F09** | Withdrawal history | Track requests; approval state vs payment state | Withdrawal history | F01 §8 |
| **F10** | New withdrawal request | Request transfer to a verified account; reserve a hold | New withdrawal request | F01 §9 |
| **F11** | Registered bank accounts (withdrawal) | Read-only verified accounts from registration module | Bank account details | F01 §10 |
| **F12** | Buyer sale entry | Multi-product sales order from available produce inventory | Enter produce sale | F02 §4 |
| **F13** | Buyer order review & submit | Verify pricing/terms; create order + reference | Review buyer order | F02 §5 |
| **F14** | Sales document | Outward PO-style document with buyer credit block | PO Created modal | F02 §6 |
| **F15** | Input catalogue & cart | Browse/search/filter supplier inputs; cart with GST | Product Catalogue & Cart | F03 §3 |
| **F16** | Supplier PO checkout | Supplier, store, schedule, product/tax summary | Purchase Order Checkout | F03 §4 |
| **F17** | Supplier PO document | PO with vendor, destination, received 0 | PO Created modal | F03 §5 |
| **F18** | Purchase order tracking | Listing with KPIs, search, status filters, Receive action | Purchase Orders | F03 §6 |
| **F19** | Goods receipt & inward stock | Challan capture, partial/full receipt, inward event | Receive Goods & Inward Stock | F03 §7 |
| **F20** | Farmer input catalogue & cart | Same catalogue pattern for farmer purchases | Farmer Order Products | F04 §3 |
| **F21** | Farmer purchase review / issue | Farmer account, issuing store, debit, payment mode | Review Purchase | F04 §4 |
| **F22** | Farmer issue document & wallet posting | Issue receipt + wallet debit + store stock deduction | Confirmation modal | F04 §5 |
| **F23** | Supplier overview | Consolidated supplier profile + financial summary | Supplier Details | F05 §1 |
| **F24** | Supplier purchase history | Procurement analytics, category split, items received | Purchase History | F05 §1 |
| **F25** | Supplier ledger | Invoice credits / payment debits / running payable | Supplier Ledger | F05 §1 |
| **F26** | Supplier bank account & payments | Verified beneficiary + NEFT/RTGS + UTR trail | Supplier Bank Account | F05 §1 |
| **F27** | Supplier account statement | Period statement + outstanding invoice | Account Statement | F05 §1 |

**Platform capabilities required by all of the above** (documented as cross-cutting, not as screens): number sequences per FPC/document type; money + GST + rounding + amount-in-words; unit handling including `1 quintal = 100 kg`; approval engine with approver identity and timestamp; duplicate-submission protection; document generation/print; tenant isolation (RLS); permission model; audit trail.

---

## 2. Existing implementation status (source-verified)

### 2.1 Frontend — what exists

| Area | Location | State |
|---|---|---|
| Role-scoped app shell | `src/roles/{fpc-admin,tsf-admin,farmer}/layout` | Exists; `AppLayout` + `AppHeader` + `AppSidebar` driven by `src/shared/layout/navigation.config.ts` |
| Routing | `src/roles/<role>/routing/index.tsx` | Exists; lazy routes + `RoleGuard` |
| Central styling | `src/styles/{tokens,semantic,components,base}` + `print*.css` | Exists; use `card-padding`, `page-title`, `page-subtitle`, `section-flow`, token colours |
| Shared UI | `src/shared/components/*` (30 components, barrel export) | Exists |
| Forms | `src/shared/forms/*` (`useFpcForm`, `useApiErrorHandler`, `FormServerError`), `src/shared/forms/wizard/*` | Exists |
| API layer | `src/app/api/baseApi.ts`, `tagTypes.ts` (already declares `Voucher`, `Stock`), `src/shared/api/endpoints/*` | Exists |
| Farmer master | `src/features/farmers/*` | Exists (registration wizard, directory, A4 document, bank/KYC step) |
| Baseline survey | `src/features/farmer-surveys/*` | Exists (crops, land, livestock, produce details) |
| Stores | `src/features/stores/*` | Exists (CRUD, dashboard, details) |
| Buyers / Suppliers | `src/features/business-partners/*` | Exists (list/form/profile, masked mobile & bank, reveal audit) |
| Shareholders | `src/features/shareholders/*` | Exists (wizard, receipt, certificate) |
| **Procurement / sales / inventory / ledger / wallet / withdrawals** | — | **Does not exist** |

`PartnerProfileLayout` contains an explicit placeholder on its Transactions tab: *"Sales, procurement, receivables, payables, and payment settlement history will populate here automatically once the transaction modules are enabled."*

### 2.2 Backend — what exists

- Layers: `Fpc.Api` (Controllers/V1, Security, Middleware) → `Fpc.Application` (Feature interfaces + DTOs) → `Fpc.Domain` (Entities/Enums) → `Fpc.Infrastructure` (Features services, Persistence + Configurations, Migrations).
- Tenancy: `IMustHaveTenant` + PostgreSQL RLS policy `fpc_tenant_isolation_policy` on every tenant table (pattern: `20261208123301_AddMultiStoreTablesAndRls.cs`).
- Cross-cutting primitives: `BaseEntity`, `IAuditableEntity`, `ISoftDeletableAudit`, `IApprovableEntity` + `ApprovalStatus` (Draft/Submitted/Approved/Rejected/OnHold), `ApprovalHistory`, `AuditLog`, `IdempotencyRecord`, outbox/Hangfire, `ApiResponse<T>` + `PagedResult<T>`.
- Masters: `Farmer` (MemberCode, ApprovalStatus, IsActive), `FarmerBankAccount` (AES-GCM + blind index + last4), `FarmerSurvey` + children incl. `FarmerProduceDetail` (Units `Kg`/`No.`/`Bundle`), `Store` (Retail/Warehouse/CollectionCentre) + `StoreMonthlySale` + `StoreInventorySummary` (aggregates only), `Commodity` master (`ItemKind`: PRODUCE / INPUT_SUPPLY / …), `BusinessPartner` + `Buyer` (CreditLimit, PaymentTermsDays) + `Supplier` (SupplierCategory, PaymentTermsDays) + encrypted bank accounts, `Fpc` (CIN/PAN/GSTIN/email/mobile/address — enough for document headers).
- **No** purchase, sales order, inventory movement, ledger, wallet, withdrawal, payment or statement entity/service/endpoint exists.
- Authorization: `Permissions` constants + `[RequirePermission]` + `PermissionAuthorizationHandler`. Only `FpcAdmin` and `TsfAdmin` pass; `Permissions.IsAllowedRole` denies every other role. Permission strings are seeded in **three** places: `DbInitializer.GetCanonicalSystemRoles()`, `AuthHelpers.ResolveActiveAccess()` and `AuthService.Workflows.cs`. Any new transaction permission must be added to all three, or the endpoint returns 403 for everyone.

### 2.3 Consequences for Produce Purchase

| Produce Purchase need | Exists? | Decision |
|---|---|---|
| Registered farmer selection | Yes (`/farmers`, paged + search) | Reuse |
| Commodity selection | Yes (`/catalog/commodities*`) | Reuse (filter `itemKind=PRODUCE`) |
| Godown / receiving location | Yes (`/stores` with `storeType` filter) | Reuse `Store` with `StoreType.Warehouse` — **requires business confirmation (OQ-09)** |
| FPC document header | Yes (`Fpc` fields + `useFpcLetterhead`) | Reuse |
| Approval status vocabulary | Yes (`ApprovalStatus`) | Reuse (Pending approval = `Submitted`) |
| Approval audit | Yes (`ApprovalHistory`, `AuditLog`) | Reuse |
| Purchase voucher + lines | **No** | New |
| Stock ledger / balances | **No** | New |
| Farmer ledger / wallet | **No** | New |
| Money / GST / amount-in-words | **No** | New shared engine |
| Unit model incl. quintal | **No** (`FarmerProduceDetail.Units` only Kg/No./Bundle) | New shared unit model |

---

## 3. Repeated UI and form patterns across all documented features

Counts are per documented feature (F01–F27) that requires the pattern. "Existing" = implemented in the current frontend.

| Pattern | Features needing it | Count | Existing reusable component |
|---|---|---|---|
| Page header (label + H1 + description + right actions) | all 27 | 27 | Inline convention (`page-title` / `page-subtitle`); no shared component → candidate |
| KPI / stat card row | F07, F09, F10, F18, F21, F23, F24, F25, F27 | 9 | `Card` used ad-hoc (`StoreStatsCards` is feature-specific) → candidate |
| Tab strip (page-level) | F01, F04, F06, F07, F08, F09, F10, F11, F15, F18, F23–F27 | 16 | Inline pattern in `PartnerProfileLayout`; no shared component → candidate |
| Workflow stage pills (Enter → Review → Receipt → Approval) | F01–F04 | 4 | None → candidate |
| Segmented filter pills (All / Pending / Approved / Rejected) | F04, F09, F18, F23, F24 | 5 | `Badge` only → candidate |
| Data table | all listing screens | 12 | `Table<T>` (columns + cell + footer + empty/loading/error states) |
| Repeatable dynamic rows | F01, F12, F15, F16, F20, F21 | 6 | None → candidate |
| Money / currency display | F01–F05, F07–F10, F12–F27 | 24 | None → candidate |
| Currency input | F10 (amount), F16 (none), F21 (read-only) | 2–3 | `Input` (no currency mask) |
| Quantity + unit input pair | F01, F12, F15, F19, F20, F21 | 6 | None → candidate |
| Searchable remote select | farmer, buyer, supplier, product, store, account | 12 | `Select` with `searchable` + `useInfiniteSelectOptions` |
| Simple select | numerous | 20+ | `Select` |
| Date picker | purchase date, order date, expected delivery, ledger ranges, statement period | 15+ | `DatePicker` (dd-mm-yyyy, min/max, clearable) |
| Numeric input | qty, rate, GST % | 8 | `Input` (type=number) |
| Textarea (remarks / rejection reason) | F04, F16, F19, F22 | 4 | `Textarea` |
| Money-in-words | F03, F14, F17, F22 | 4 | None → candidate (server-generated) |
| Status badge | all transactional | 20+ | `Badge` (`success`/`warning`/`danger`/`info`/`neutral`) |
| Info / rule banner | F01, F02, F04, F08, F11, F13, F19 | 8 | `Alert` (`info`/`warning`/`success`/`danger`, tones) |
| Confirmation modal | all destructive/irreversible actions | 15+ | `ConfirmationModal` |
| Document preview modal (print + download) | F03, F14, F17, F22, F27 | 5 | `Modal size="2xl"` + `PrintPortal` + `print-document.css` |
| Party bank details block (masked + verified) | F10, F11, F26 | 3 | `RevealablePiiField`, `PartnerBankFields` (form), `MemberBankAccountsSection` |
| Address / location block | F06, F23, F26 | 3 | `LgdStateDistrictFields` (input) + `VillageInfiniteSelect` |
| Approval action bar (Approve / Reject + reason) | F04, F19 | 2 | `Button` + `ConfirmationModal` |
| Pagination | F06, F07, F18, F24, F25 | 5 | `Pagination` + `usePaginationState` |
| Empty / loading / error states | all | 27 | `Table` states, `PageLoadingFallback`, `GlobalLoadingOverlay`, `Alert` |

---

## 4. Reusable component inventory (summary — detail in `01-reusable-forms-and-components.md`)

### 4.1 Reuse unchanged (already sufficient)

`Button`, `Card` (+ Header/Title/Description/Content/Footer), `Badge`, `Alert`, `Table`, `Modal`, `ConfirmationModal`, `Select`, `MultiSelect`, `Input`, `Textarea`, `Checkbox`, `Radio`, `Switch`, `DatePicker`, `FormField`, `InfoTooltip`, `Pagination`, `ProgressBar`, `RowActionsMenu`, `FileUpload` + `UploadQueueList`, `ValidationModeToggle`, `PageLoadingFallback`, `RouteErrorBoundary`, `GlobalLoadingOverlay`, `NotificationProvider`, `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions`, `useFpcForm`, `useApiErrorHandler`, `formatters in src/shared/utils/date.ts`, `financialYear.ts`.

### 4.2 Extend the existing component (behaviour-preserving, opt-in props only)

| Component | Extension | Why opt-in is safe |
|---|---|---|
| `Table<T>` | optional `dense`, `footerRows`, `stickyHeader` | new props default to current behaviour |
| `Select` | optional `optionHint` (secondary text in option) | additive |
| `Input` | optional `prefix`/`suffix` (₹, /kg, unit) | additive |
| `Modal` | optional `stickyFooter` | additive |
| `Alert` | already supports `title` + `variant`; no change needed | — |

### 4.3 New shared (not feature-specific) components

1. `PageHeader` — label, title, description, actions slot (27 screens).
2. `StatCard` / `StatCardGrid` — label, value, caption, icon, optional accent bar (F07, F09, F10, F18, F21, F23–F27).
3. `TabNav` — accessible tab strip with `role="tablist"` (16 screens).
4. `StageStepper` — numbered workflow pills with completed/active/upcoming states (F01–F04 and later flows).
5. `FilterPills` — single-select status filter group (F04, F09, F18, F23, F24).
6. `MoneyValue` — one place for ₹ formatting, Indian grouping, negative styling, decimals policy.
7. `QuantityUnitField` — quantity + unit pair with unit-aware validation.
8. `DynamicRowTable` — repeatable editable rows (add/edit/remove, keyboard flow, row-level errors).
9. `AmountInWords` — display only; the **string is produced by the API** so screen and document always agree.
10. `EntitySelect` — remote searchable select wrapping `Select` + `useInfiniteSelectOptions` + `FormField` (farmer/product/store/account).
11. `DocumentPreviewModal` — print/download shell for all generated documents.
12. `StatusBadge` — maps domain status string → `Badge` variant, single mapping table.

### 4.4 Deliberately **not** generalised

- A universal "business form" component or a schema-per-screen engine.
- The purchase line-item editor's *business* rules (eligibility, godown default, tax resolution, quintal conversion policy) — the shared `DynamicRowTable` provides mechanics; the feature owns the rules.
- Document bodies: each document type is its own component (`PurchaseDocument`) even though it shares `DocumentPreviewModal` and the letterhead.

---

## 5. Shared API and database requirements

### 5.1 Shared API conventions to follow

- Base: `/api/v1/<resource>`; envelope `ApiResponse<T>`; paging `PagedResult<T>` with `pageNumber`/`pageSize`/`sortBy`/`sortDescending`.
- Errors: RFC 7807 `ProblemDetails` with `errors` keyed by PascalCase property names (the FE `apiErrors.ts` already maps case-insensitively).
- Mutations that create money/stock must accept an idempotency key and be safe on retry.
- Every tenant-scoped read/write resolves FPC from `ITenantContext` / `ICurrentUserService.ActiveFpcId`; `TsfAdmin` is read-only for FPC operational writes (existing `StoreService` pattern).

### 5.2 Shared database requirements

| Need | Proposal | First consumer |
|---|---|---|
| Document numbering per FPC + type | `fpc_document_sequences(fpc_id, document_type, last_number, updated_at_utc)` with unique `(fpc_id, document_type)`, allocated inside the same transaction as the document | F02 (purchase voucher) |
| Stock movements (**one ledger for all stock**) | `inventory_stock_ledger(fpc_id, store_id, stock_domain, item_ref_id, commodity_id?, input_product_id?, batch_id?, movement_type, quantity, unit, quantity_in_base_unit, reference_type, reference_id, posted_at_utc)` — `stock_domain` ∈ `Produce`/`Input`; `movement_type` ∈ `Inward`/`Outward`/`Reversal`; unique `(reference_type, reference_id, item_ref_id)` prevents double posting | F01, F03, F04 |
| Stock on hand (**one balance table**) | `inventory_stock_balances(fpc_id, store_id, stock_domain, item_ref_id, unit, on_hand_quantity)` updated inside the posting transaction; unique key per store+domain+item+unit; never negative | F01, F02, F03, F04 |
| Party money movements (**one party ledger**) | `party_ledger_entries(fpc_id, party_type, party_id, entry_date, reference_type, reference_id, entry_type, description, credit_amount, debit_amount, running_balance, posted_at_utc, posted_by_user_id)` — `party_type` ∈ `Farmer`/`Supplier`; unique `(reference_type, reference_id, entry_type)` for idempotent posting; one writer service | F01, F04, F05, F08, F25, F27 |
| Wallet holds | `farmer_wallet_holds(fpc_id, farmer_id, source_type, source_id, amount, status, created_at_utc)` | F09, F10, F22 |
| Units | Canonical unit codes + conversion factors (kg base; quintal = 100 kg) as a shared lookup, not free text | F01 |
| Tax | Commodity → GST % configuration with effective dating; snapshot per line at submit | F01, F03 |

All new tables: `fpc_id` NOT NULL + `IMustHaveTenant` + RLS policy copied from the stores migration; money `numeric(18,2)`, rates `numeric(18,4)`, quantities `numeric(18,3)`.

---

## 6. Feature dependency map

```
Tier 0 (exists): auth/session · tenant+RLS · roles/permissions · farmer master · commodity master
                 store master · partner masters · FPC letterhead · print shell · approval vocabulary

Tier 1 (shared engines — build before any transaction screen):
   M1 Money/GST/rounding/amount-in-words      M5 Inventory ledger + balances
   M2 Units + conversions (kg/quintal)         M6 Party ledger (debit/credit/running balance)
   M3 Document generator + download/print      M7 Wallet + holds
   M4 Approval + posting engine + idempotency  M8 Document sequences

Tier 2 (features):
   F01 → F02 → F03
              └→ F04 → F05 → { F07 → F08 → { F09, F10 ← F11 } }
   F15 → F16 → F17 → F18 → F19
              └→ F23/F24 → F25 → F27 ; F26
   F12 → F13 → F14            (needs M5 available produce)
   F20 → F21 → F22            (needs M5 store stock + M7 wallet)
   F06 (read-only, independent; needs farmer master only)
```

**Blocking edges (must precede):**

| Feature | Blocked by |
|---|---|
| F03, F04 | F02 |
| F05 | F04, M5, M6, M7 |
| F07, F08 | F05 |
| F09 | F08, F10 |
| F10 | F11, F08 |
| F12, F14 | F05 (produce exists only after approved procurement), M5 |
| F17 | F16 |
| F19 | F18, M5 |
| F21, F22 | F20, M5, M7 |
| F24 | F19, F17 |
| F25, F27 | F24/F26 payment + invoice records |
| F26 | supplier bank master (exists) + new payment records |

**Circular-dependency risks**

1. F10 needs "available to withdraw" from F08, while F08 needs postings from F05 and holds from F10 → break by defining *available = posted balance − active holds* as a single server-side computation (one service, one formula), not by cross-feature calls.
2. F12 needs stock that only F05 produces → acceptable, but means Flow 01 must reach a usable state before Flow 02 starts.
3. F22 debits the wallet that F05 credits → share M6/M7 rather than duplicating wallet maths per flow.

---

## 7. Recommended development sequence (with reasons)

| Order | Scope | Why here |
|---|---|---|
| 0 | Decisions on open questions; shared engines M1–M8 | 27 features share money, units, stock and ledger; retrofitting later is the largest cost risk |
| 1 | **F01 → F02 → F03 (Produce Purchase)** | First requested feature; creates the produce stock and farmer-credit pipeline every other flow consumes |
| 2 | F04 → F05 | Without approval posting, no stock and no farmer credit exist; F07/F08/F12 are impossible |
| 3 | F07 → F08 | Read-only over posted data; validates the ledger before money leaves the system |
| 4 | F11 → F10 → F09 | Movement of money; needs a proven available-balance formula |
| 5 | F06 | Presentation over existing farmer/survey data; not a blocker |
| 6 | F15 → F16 → F17 → F18 → F19 | Introduces the input catalogue (SKU/price/batch) and goods receipt — the largest new schema |
| 7 | F23 → F24 → F25 → F26 → F27 | Supplier finance suite; depends on phase 6 receipts and invoices |
| 8 | F12 → F13 → F14 | Needs available produce stock + unresolved outward stock rules |
| 9 | F20 → F21 → F22 | Reuses phases 2/4/6 assets; cheapest flow once they exist |
| 10 | Hardening | Regression on existing Farmers/Surveys/Stores/Buyers/Suppliers, RLS isolation tests, print parity |

---

## 8. Cross-feature architecture recommendations

1. **One posting engine, many callers.** `IStockPostingService` and `IPartyLedgerService` own all quantity/money movement. Features call them inside their own transaction; features never write ledger rows directly.
2. **Status dimensions stay separate.** Approval, delivery/receipt and settlement are independent (Flow 01 §11.4). Never collapse them into one field — this is the single most repeated warning in the document.
3. **Snapshot on submit.** Line rows keep commodity name, category/grade, unit, rate, GST % and the computed amounts as at submission; master-data edits must not rewrite history (document's own requirement for documents and supplier payments).
4. **Server is the calculator.** Totals, GST, rounding, amount-in-words and available balances are computed server-side and returned; the client only previews. Required by the document's concurrency and "amount in words must match" rules.
5. **Idempotency everywhere money moves.** `IdempotencyRecord` exists — use it on submit, approve, reject, withdraw.
6. **Eligibility is a server-side predicate, not a UI filter.** And it must be a single named policy (e.g. `FarmerEligibility.Purchasable`) reused by the picker, the submit validator and the approval check.
7. **Document rendering is one shell + typed bodies.** `DocumentPreviewModal` + `PrintPortal` + per-document component; server returns a `DocumentDto` snapshot.
8. **Permissions are declared once, seeded in three places.** New permission groups (`procurement:*`, `inventory:*`, `finance:*`) must be added to `Permissions.cs`, `DbInitializer`, `AuthHelpers`, and the `TsfAdmin` fallback list in `AuthService.Workflows.cs` — otherwise the feature is unreachable for FpcAdmin.
9. **No new client state library.** Server state via RTK Query endpoints with new tag types (`Voucher`, `Stock` already exist as tag names); local form state via React Hook Form + Zod.
10. **Navigation grows by module, not by screen.** Add one `Business Operations`-style group (e.g. `Procurement`, `Finance`) containing the flow's screens; do not copy the demo chrome from the reference images.

---

## 9. Risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | No ledger/stock backbone exists; 23 of 27 features depend on it | High | Build M1–M8 first (phase 0) |
| R2 | Permissions are hard-denied for every role except FpcAdmin/TsfAdmin | High | Seed new permissions in all three places; the "Admin / Accountant" approval screen in the reference image cannot be honoured until a role decision is made (OQ-06) |
| R3 | `Store` (with `StoreType.Warehouse`) vs the document's "godown" | Medium | Confirm OQ-09 before building the godown picker |
| R4 | Unit model mismatch (`Kg`/`No.`/`Bundle` today, kg+quintal+bags+litres+packs required) | Medium | Build the shared unit model once (M2) |
| R5 | Image/document inconsistencies (payment method, amounts, dates, "Pending Delivery") | Medium | Treated as open questions; never hardcode sample values |
| R6 | Reference images show a sidebar/breadcrumb system that differs from the current app shell | Medium | Out of scope per F01 §15; reuse existing `AppLayout` (see plan §9) |
| R7 | No GST/tax configuration exists | Medium | M1 tax lookup with default 0% for produce; snapshot per line |
| R8 | Concurrency on stock/payable/wallet balances | High | Single-transaction posting + row-level locks + idempotency keys |

---

## 10. Open questions carried by this document

| ID | Question | Blocks |
|---|---|---|
| OQ-01 | Which payment method is authoritative on the entry screen (image shows *Cash* selected while displaying "Farmer wallet · Amount to credit ₹8,000")? | F01, F02 |
| OQ-02 | What data does "Bank transfer" capture (reference, date, proof)? Does "Cash" create any settlement record? | F01 |
| OQ-03 | Which farmer statuses may be purchased from (`Draft` sample record appears selectable)? | F01, F06 |
| OQ-04 | What does the "Receipt" stage mean for farmer procurement, and should the document say "Pending Delivery" (as the image does) or "Pending approval"? | F03 |
| OQ-05 | Where does GST % per commodity come from, and is the grand total rounded? | F01, F03 |
| OQ-06 | Roles: can `Accountant` approve (as the approval-screen subtitle implies), and does that role need to be enabled? | F04 |
| OQ-07 | Is rejection reason mandatory? | F04 |
| OQ-08 | Unit set + whether mixed units are allowed within one voucher; is `1 quintal = 100 kg` a hard conversion or a display note only? | F01 |
| OQ-09 | Is "godown" the existing `Store` with `StoreType.Warehouse`, or a new entity? | F01, F12, F16, F21 |
| OQ-10 | Does approval auto-settle (credit wallet) or is settlement a separate step (the ledger/withdrawal screens imply separate)? | F05, F08, F09 |

(Produce-purchase-specific questions OQ-11…OQ-21 are listed in that feature's plan; buyer-sale-specific questions BQ-01…BQ-18 are listed in the Buyer Buy Commodity plan.)

---

## 11. Addendum v2 — Buyer Buy Commodity (F12–F14)

Added after analysing the three Buyer Buy Commodity reference screens with the Flow 02 sections of the document. Everything in §1–§10 stands; this section only adds what Flow 02 changes.

### 11.1 Status of Flow 02 features after this analysis

| ID | Feature | Status | Basis |
|---|---|---|---|
| F12 | Buyer sale entry | **Fully analysed — ready to plan** | 1 screen, Flow 02 §4 |
| F13 | Buyer order review & submit | **Fully analysed — ready to plan** | 1 screen, Flow 02 §5 |
| F14 | Sales document | **Fully analysed — ready to plan** | 1 screen, Flow 02 §6 |

Flow 02 has **no approval queue, no farmer side, no wallet/ledger, no withdrawals** in the supplied screens. Its lifecycle ends at "Pending Delivery" with subsequent delivery/payment excluded by the document (Flow 02 §3, §13).

### 11.2 Buyer-sale data the platform already has (verified)

| Need | Existing source | Notes |
|---|---|---|
| Buyer identity, code, address, GSTIN, contact person, masked mobile | `BuyerListItemDto` / `BuyerProfileDto` + `BusinessPartnerSummaryDto` | includes `buyerCode` (e.g. `BUY-001`) and `businessName` |
| Buyer credit limit | `Buyer.CreditLimit` → `creditLimit` | enforcement policy still undefined |
| Buyer payment terms | `Buyer.PaymentTermsDays` → `paymentTermsDays` | single source of truth to resolve the 30-vs-15-day conflict |
| Buyer business type | `Buyer.BuyerType` (`Mill`/`Trader`/…) | shown only on the document |
| Dispatch godown | `Store` (`StoreType.Warehouse`) | same mapping decision as Produce Purchase (OQ-09) |
| Commodity + grade + SKU | `Commodity` master | **no SKU/grade/packing master exists** — the screen's `PRD-001` / `Standard` have no current source |
| Selling rate | none | no price/sales catalogue exists today |
| Available produce stock | none | produced only after Produce Purchase approval posting (M5) |

### 11.3 What Flow 02 adds to the shared architecture

| Addition | Why | Reused by |
|---|---|---|
| `sales_orders` + `sales_order_lines` tables (FPC-scoped, RLS) | no sales transaction exists | F12–F14; later buyer receivables |
| Sales order status vocabulary (`Draft`, `Submitted`, `Pending Delivery`, `Partially Dispatched`, `Dispatched`, `Cancelled`) | sales lifecycle is **not** the approval lifecycle | F14, F18-like tracking later |
| Stock **reservation** concept (separate from balance and from movement) | screen sells "available Produce Inventory" but the document explicitly does not establish when stock is reserved or deducted (§8.1) | F12, F19, F21 |
| Document type registry (`PurchaseOrder` vs `SalesOrder`/`DraftInvoice`) | all flows currently emit a document titled "PURCHASE ORDER" | F03, F14, F17, F22 |
| SKU / grade-category / selling-price model | `PRD-001`, `Standard`, `₹30/kg` have no master today | F12, F15, F24 |
| Credit-limit evaluation service (policy-driven) | buyer credit limit is displayed but its enforcement is undefined (§6.4, §8.2) | F13, later receivables |

### 11.4 Produce Purchase vs Buyer Buy Commodity — reuse and divergence

**Genuinely reusable (same shape, same meaning)**

| Asset | Producer | Consumer |
|---|---|---|
| `MoneyValue`, `AmountInWords`, money/units utilities | F01 | F12–F14 |
| `TotalsCard` (label/value totals block) | F01 | F12–F14 |
| `EntitySelect` (buyer / commodity / godown) | F01 | F12–F14 |
| `QuantityUnitField` | F01 | F12 composer |
| `AddItemComposer` (product + quantity + `Add Item`) | F12 | F15, F20 (carts) |
| `DocumentPreviewModal` + `DocumentLetterhead` | F01 | F14 |
| `StatusBadge`, `PageHeader`, `Table` (`dense`), `Alert` info panel | F01 | F12–F14 |
| Number sequences, idempotency, RLS pattern, permission groups, DTO/envelope conventions | F01 | F12–F14 |
| Stock balance read model | F01 posting | F12 availability checks |

**Must stay separate (different business meaning)**

| Concern | Produce Purchase | Buyer Buy Commodity |
|---|---|---|
| Direction | Farmer → FPC (inward) | FPC → Buyer (outward) |
| Money | FPC pays farmer; wallet credit + payable | FPC receives from buyer; receivable + credit limit |
| Status | Approval (`Draft/Submitted/Approved/Rejected`) | Order/delivery (`Draft/Submitted/Pending Delivery/…`) |
| Approval queue | Required (F04/F05) | **None** in the supplied flow |
| Stock effect | Increase godown stock on approval | Consume/reserve produce stock (timing unresolved) |
| Tax basis | GST on purchase, usually 0% for produce | GST on sale + credit terms |
| Document | Purchase receipt/voucher | Buyer-facing order/invoice draft |
| Party block | Farmer + bank & DBT | Buyer + credit limit + payment terms |

**Conclusion:** share the *plumbing* (money, units, documents, selectors, ledger primitives, posting outbox), never the *policy* (direction, status, approval, credit, stock timing).

### 11.5 Updated risk additions

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R9 | No SKU/grade/selling-price master exists, yet the screen is built around them | High | Decide the product model (extend `Commodity` vs new `SalesProduct`) before F12 |
| R10 | Outward stock timing undefined; document text contradicts itself ("inventory updated upon goods receipt" for a sale) | High | Explicit decision BQ-05; implement reservation, not silent deduction |
| R11 | Buyer credit limit displayed but no receivables ledger exists | Medium | Policy-driven check (warn/block) with explicit configuration |
| R12 | Sales order numbering vs "PO" document title | Medium | Single numbering + document-type decision (BQ-04/BQ-06) |

---

## 12. Addendum v3 — Farmer Order Products (F20–F22)

Added after analysing the full Flow 04 section (§1–§12) and its three reference screens. §1–§11 stand; this section records only what Flow 04 changes.

### 12.1 Status of Flow 04 features

| ID | Feature | Status | Basis |
|---|---|---|---|
| F20 | Farmer input catalogue & cart | **Fully analysed — ready to plan** | 1 screen, Flow 04 §3 |
| F21 | Farmer purchase review / issue | **Fully analysed — ready to plan, 1 stage unresolved** | 1 screen, Flow 04 §4 |
| F22 | Farmer issue document & wallet posting | **Analysed — document type contested** | 1 screen, Flow 04 §5 |

Flow 04 has **no approval queue** (unlike Flow 01) and **no supplier side**. Its unresolved core is the transaction stage boundary: the review screen says "the farmer account will be charged when the issue is confirmed", while the document says "status Pending Delivery … inventory will be updated upon goods receipt" (Flow 04 §9.8).

### 12.2 Farmer-side data the platform already has (verified)

| Need | Existing source | Notes |
|---|---|---|
| Farmer identity, mobile, village, district, state | `Farmer` (`FullName`, `MobileNumber`, `Village`, `District`, `State`) | **the document's `F-001` has no equivalent** — the real identifier is `MemberCode` (e.g. `FPC-102`) |
| Farmer availability for a sale | `Farmer.ApprovalStatus`, `IsActive` | only `Approved` + active farmers may buy |
| Farmer bank / KYC | `FarmerBankAccount` | not needed by Flow 04 (wallet/cash/UPI) |
| Farmer wallet, account balance, outstanding | **none** | no wallet or ledger entity exists anywhere in the backend |
| Issuing store | `Store` (`storeCode`, `storeName`, `addressLine`, `managerName`, `contactNumber`) | same master as the other flows |
| Input products, prices, GST, batch | **none** — planned only in Flow 03 (`input_products`, `input_product_batches`, `input_product_suppliers`) | Flow 04 must **consume** that catalogue, never create a second one |
| Input stock by store | **none** — planned in Flow 03 (`inventory_stock_balances` with `stock_domain = Input`, `inventory_stock_ledger`) | outward issue needs the same backbone built once (audit A-01) |
| Payment method vocabulary | **none** | Flow 01 plans wallet/cash/bank transfer; Flow 04 needs wallet/cash/UPI → one shared enum |

### 12.3 What Flow 04 adds to the shared architecture

| Addition | Why | Reused by |
|---|---|---|
| `farmer_purchases` + `farmer_purchase_lines` tables (FPC-scoped, RLS) | no farmer-facing sale exists; name matches the Flow 04 plan (§17) | F20–F22 |
| Wallet **debit** path on the ledger built for Flow 01 (credit side) | the same ledger must serve credit and debit | F08, F10, F22 |
| Shared `PaymentMethod` enum (`FarmerWallet`, `Cash`, `Upi`, `BankTransfer`) | three flows each inventing a vocabulary would fragment reporting | F01, F02, F04 |
| Outward posting on `inventory_stock_ledger` + stock decrement on issue | Flow 03 only built the inward direction | F21, F22 |
| Two-stage decision: **order/placed** vs **issued** | §9.8 explicitly warns against debiting the farmer while the issue state is ambiguous | F21, F22 |
| `WalletDeltaCards` (opening / movement / closing) | the confirmation screen shows four balance cards | F07, F22, F25 |

### 12.4 Four-way reuse and divergence

| Dimension | Flow 01 Produce Purchase | Flow 02 Buyer Buy Commodity | Flow 03 Order Stock from Supplier | **Flow 04 Farmer Order Products** |
|---|---|---|---|---|
| Direction | Farmer → FPC | FPC → Buyer | Supplier → FPC | **FPC → Farmer** |
| Catalogue | none (rate typed per line) | product picker | input catalogue + cart | **same input catalogue + cart** |
| Counterparty | farmer (credit) | buyer (credit limit) | supplier (payable) | **farmer (debit)** |
| Approval | required | none | none | **none** |
| Stock | inward on approval | outward/reserve | inward on receipt | **outward on issue** |
| Money | wallet credit + payable | receivable | payable (later) | **wallet/cash/UPI collected now** |
| Status | `Draft/Submitted/Approved/Rejected` | `Draft/Submitted/Pending Delivery` | `Pending Delivery/Partially Received/Received/Cancelled` | **`Draft/Issued/Cancelled` (or Placed→Issued)** |
| Document | purchase receipt | buyer order | supplier PO | **issue receipt / sales invoice (not "PO")** |

**Conclusion (unchanged principle):** share the *plumbing* — catalogue, cart, stepper, money/units, selectors, document shell, status badge, ledger primitives and stock backbone — and keep the *policy* separate: Flow 04 debits a farmer and reduces input stock at issue time, with no approval step and a farmer-facing document.

### 12.5 Additions to the risk register

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R13 | Two incompatible lifecycle readings in one flow ("Pending Delivery" vs "charged on issue") | High | Decide the stage model before F21; default to a single atomic **issue** transaction |
| R14 | The document reuses the supplier "PURCHASE ORDER" title and `PO-2026-0005` for a farmer sale | High | Document-type registry + farmer-specific title and numbering (F22) |
| R15 | The reference shows three different balance figures (₹18,000 / ₹8,000 / ₹9,196) with no definitions | High | Define account balance vs wallet available vs credit; show one authoritative value per label |
| R16 | Flow 04's catalogue is literally Flow 03's catalogue; a second product table would fragment stock | High | Consume `input_products` / `inventory_stock_balances`; no new product master |
| R17 | Wallet arithmetic in the reference is wrong by ₹6 (9,196 − 156 = 9,040 ≠ 9,046) | Medium | Server-computed balances only; never trust client display state |

---

## 13. Addendum v4 — Supplier Management (F23–F27)

Added after analysing Flow 05 (§1–§7) and its five reference screens. §1–§12 stand; this section records only what Flow 05 changes.

### 13.1 Status of Flow 05 features

| ID | Feature | Status | Basis |
|---|---|---|---|
| F23 | Supplier overview (profile + financial summary) | **Partly exists** — profile exists, financial summary does not | 1 screen, F05 §1 |
| F24 | Supplier purchase history & items | **Fully analysed — ready to plan** | 1 screen, F05 §2 |
| F25 | Supplier ledger (payables) | **Fully analysed — ready to plan** | 1 screen, F05 §3 |
| F26 | Supplier bank account & payments | **Partly exists** — accounts exist, verification + payments do not | 1 screen, F05 §4 |
| F27 | Supplier account statement | **Fully analysed — ready to plan** | 1 screen, F05 §5 |

**Folder naming:** requested at `features/supplier-details/`, so the plan lives there while its scope is all five screens of Flow 05. "Supplier Details" is screen 1, not the whole flow.

### 13.2 The Business Partner architecture (source-verified — this is the decisive finding)

`Fpc.Domain/Entities/BusinessPartnerEntities.cs` already models suppliers exactly as Flow 05 needs:

| Entity | Key fields | Note |
|---|---|---|
| `BusinessPartner` | `PartnerCode`, `BusinessName`, `Gstin`, `Pan`, `ContactPerson`, `MobileNumber`, `LandlineNumber`, `Email`, `Address`, `StateCode`, `DistrictCode`, `State`, `District`, `PinCode`, `Status`, `Roles` | **one organisation record**; a supplier that is also a buyer keeps one identity |
| `BusinessPartnerRole` | `RoleType` (`BUYER`/`SUPPLIER`) | role, not a second organisation |
| `Supplier` | `BusinessPartnerId` (1:1), `SupplierCode`, `SupplierCategory`, `PaymentTermsDays`, `Status` | the profile the screens render |
| `BusinessPartnerBankAccount` | encrypted `AccountNumberEncrypted` + `AccountNumberHash` + `AccountNumberLastFour`, `IfscCode`, `BankName`, `BranchName`, `AccountType`, `IsPrimary` | **shared across roles**; AES-256-GCM, same pattern as `FarmerBankAccount` |
| `BusinessPartnerDocument` | `DocumentType`, `FileName`, `StorageProvider`, `StorageKey`, `ContentType`, `SizeBytes` | already able to hold a cancelled cheque |

**What is missing for Flow 05:** account **verification** (status / verified-at / verified-by / evidence), supplier **payables** (invoices, payments, ledger, opening balance), purchase history (owned by Flow 03), and statements. Nothing about supplier identity needs a new table.

### 13.3 What Flow 05 adds to the shared architecture

| Addition | Why | Reused by |
|---|---|---|
| `supplier_invoices` (FPC-scoped) | ledger credits must be posted invoices, not purchase rows | F25, F27 |
| `supplier_payments` (NEFT/RTGS + UTR) | debits need a payment record with a bank reference | F25, F26, F27 |
| `party_ledger_entries` rows with `party_type = Supplier` (running payable) | **the same ledger** as the farmer side, discriminated by `party_type` (audit A-02) | F25, F27 |
| Bank verification fields on `BusinessPartnerBankAccount` | §4.3 requires status, date, verifier, evidence | F04 (buyer bank blocks), F26 |
| Statement numbering `STMT-<CODE>-<FY>-<MMDD>` | statement is a numbered document | F27 |
| `LedgerTable` with running balance + `StatementDocument` shell | both reuse the same journal rendering | F25, F27, later buyer receivables |

### 13.4 Five-way reuse and divergence

| Dimension | F01 Produce | F02 Buyer | F03 Supplier PO | F04 Farmer order | **F05 Supplier mgmt** |
|---|---|---|---|---|---|
| Direction | in (produce) | out (produce) | in (inputs) | out (inputs) | **none — read/finance view** |
| Party master | `Farmer` | `BusinessPartner` + `Buyer` | `BusinessPartner` + `Supplier` | `Farmer` | **`BusinessPartner` + `Supplier` (same record as F03)** |
| Creates transactions | yes | yes | yes | yes | **no — aggregates and posts finance** |
| Money side | farmer credit | buyer receivable | supplier payable | farmer debit | **supplier payable ledger** |
| Tables owned | purchase voucher, farmer ledger | sales order | PO, receipt, input stock | farmer purchase | **invoices, payments, supplier ledger** |
| Document | purchase receipt | buyer order | supplier PO | issue receipt | **account statement** |
| Reuses F03 data | — | — | — | — | **yes: purchase history = F03 POs/receipts** |

**Conclusion:** Flow 05 is the only **read/aggregate + finance-posting** flow. It must not create supplier identity, products or stock; it consumes F03's purchases and adds only the payables layer. Its profile screens must extend the existing `PartnerProfileLayout` rather than introduce a second supplier page.

### 13.4b Naming correction (audit v5)

The ledger table for supplier payables is **`party_ledger_entries`** with `party_type = Supplier`, not a separate `supplier_ledger_entries` table. One writer computes the running balance for both directions.

### 13.5 Additions to the risk register

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R18 | Two reference families for the same purchase (`PUR-IN-2026-0009` in procurement vs `UAI/26-27/119` in the ledger) with no documented link | High | Invoice table carries the purchase reference; decide which is the supplier-facing document number |
| R19 | Overview says ₹45,000 fully paid; ledger says ₹1,56,564 invoiced / ₹18,750 payable | High | One aggregation service with an explicit reporting period; no per-screen totals |
| R20 | Bank account shown as 7342 on the overview and 4182 everywhere else | Medium | Single primary-beneficiary source; overview must read the same account |
| R21 | Landline accepted where a mobile is required (11 digits) | Medium | Separate mobile/landline validation; warning until a verified mobile exists |
| R22 | No supplier ledger exists; all five screens show financial data that has no source | High | Build supplier postings on `party_ledger_entries` + posting rules before F23 metrics |
| R23 | `PartnerProfileLayout` is shared with Buyers; adding ledger/bank/statement tabs changes the buyer screen | Medium | Tabs become props; buyer composition unchanged |

---

## 14. Audit summary (v5) and canonical registries

Full detail: `02-cross-feature-architecture-audit.md` (findings, ownership, dependency matrix), `03-cross-feature-reusable-components-matrix.md` (components), `04-implementation-plan-audit-report.md` (coverage, readiness, counts).

### 14.1 Canonical shared registries

**Stock** — one ledger + one balance table for every domain:
`inventory_stock_ledger` (`stock_domain` ∈ `Produce`/`Input`, `item_ref_id`, optional `commodity_id`/`input_product_id`/`batch_id`, `movement_type` ∈ `Inward`/`Outward`/`Reversal`) and `inventory_stock_balances` (unique per store + domain + item + unit). Posting sources: F01 approval (inward produce), F02 reserve/consume (produce), F03 goods receipt (inward input), F04 issue (outward input). One posting service; no feature writes these tables directly.

**Party money** — one ledger: `party_ledger_entries` (`party_type` ∈ `Farmer`/`Supplier`, `party_id`, credit/debit, running balance), written only by the ledger service. `farmer_wallet_holds` stays farmer-only.

**Payment vocabulary** — one enum: `PaymentMethod { FarmerWallet, Cash, Upi, BankTransfer }`. F01 uses wallet/cash/bank; F04 uses wallet/cash/UPI; F05 records supplier payments by mode (`Neft`/`Rtgs`/`Cheque`/`Upi`) in its own payment record.

**Numbering** — `fpc_document_sequences(fpc_id, document_type, last_number)`: `PUR-RCP` (produce receipt), `PO` (supplier order), `PUR-IN` (inward voucher), `PAY` (supplier payment), `STMT` (statement), `SO` (sales order), plus the F04 issue reference (title open). Supplier invoice numbers are **external** values stored as-is.

**Status vocabularies** — `ApprovalStatus` (F01 only), `PurchaseOrderStatus` (F03), `SalesOrderStatus` (F02), `FarmerPurchaseStatus` (F04), `SupplierInvoiceStatus` + `PaymentStatus` (F05), `InventoryMovementType` (shared). No flow reuses another's status enum.

### 14.2 Consolidated dependency summary

`P` → F01 → {F02, F04}; `P` → F03 → {F04, F05}; F01 → {F04, F05}. **20 documented dependencies, 0 cycles** (`02` §3).

### 14.3 Readiness

| Flow | Docs | Implementation |
|---|---|---|
| F01 | ready | blocked on platform backbone + 5 decisions |
| F02 | ready | blocked on F01 stock + SKU master + 3 decisions |
| F03 | ready | blocked on catalogue/stock decisions |
| F04 | ready | blocked on F03 + F01 + 4 decisions |
| F05 | ready | blocked on F03 + ledger + 3 decisions |

### 14.4 Audit totals

27 features · 26 screens · 70 reusable items catalogued · 17 new shared builds · 20 dependencies · 0 circular · 24 inconsistencies (14 corrected, 4 recommendations, 6 clarifications) · 12 correction groups applied across 12 files · 99 open questions (89 feature-level + 10 architecture) · 12 implementation-blocking decisions · 0 source/DB changes.

### 11.6 Sequencing impact

No change to §7. Buyer Buy Commodity stays at position 8 (after Produce Purchase approval posting and the shared engines), because it consumes produce stock that only F05 creates and the SKU/price model that also gates Flow 03's catalogue.
