# 05 — Master Feature Integration & Implementation Blueprint (FPC Platform)

**Status:** Blueprint v1 — documentation and implementation planning only. **No source code, API, schema, migration, package or configuration was changed.** No feature was implemented.
**Audience:** the AI coding assistant (or developer) that will implement each feature, one at a time, inside the existing architecture.
**Repositories:** frontend `D:\Manoj_Space\projects\FPC` · backend `D:\Manoj_Space\projects\FPC Backend`
**Source of requirements:** `C:\Users\LHS\Downloads\Feature Documentation.docx` (5 flows, 26 screens)

---

## 0. How to use this document

This blueprint is the **integration authority**. It does not replace the feature plans; it tells you where each feature fits, what it may touch, what it must reuse, and in what order it must be built.

### 0.1 Authority and precedence (read this before editing anything)

When two documents disagree, apply this order and **stop if the conflict is architectural**:

| Rank | Source | Authority over |
|---|---|---|
| 1 | `Feature Documentation.docx` | business requirements, screen content, calculations |
| 2 | **this blueprint** (`05`) | cross-feature integration, ownership, sequencing, contracts between features |
| 3 | feature plan (`features/<flow>/<flow>-implementation-plan.md`) | feature detail: fields, validation, screen behaviour, acceptance criteria |
| 4 | feature checklist (`*-checklist.md`) | the definition of done for that feature |
| 5 | `00` / `01` / `02` / `03` / `04` | architecture summaries, component registry, audit record |
| 6 | existing code | *how* something is done — never *whether* it should be done |

A conflict between rank 1–3 and the code means **the code is incomplete, not that the requirement is wrong**. A conflict between two ranks 1–3 means **stop and report** (template in §13.3). Never resolve an architectural conflict silently.

### 0.2 Documents read to produce this blueprint

| Document | Lines | What was taken from it |
|---|---|---|
| `Feature Documentation.docx` | 5,815 paragraphs | all five flows, screen content, calculations, statuses, rules |
| `00-overall-feature-architecture.md` | 580 | platform gaps, feature IDs, dependency map, risks, addenda v2–v4, audit summary |
| `01-reusable-forms-and-components.md` | 454 | component inventory, extensions, consolidated registry (§13) |
| `02-cross-feature-architecture-audit.md` | 276 | 24 findings, ownership table, registries, per-feature matrix |
| `03-cross-feature-reusable-components-matrix.md` | 272 | 70 reusable items, validation split, build backlog, anti-patterns |
| `04-implementation-plan-audit-report.md` | 290 | coverage F01–F27, accuracy findings, readiness, counts, path verification |
| Produce Purchase plan / checklist | 1,209 / 266 | 24 sections, 178 checkboxes |
| Buyer Buy Commodity plan / checklist | 706 / 207 | 22 sections, 137 checkboxes |
| Order Stock from Supplier plan / checklist | 932 / 106 | 26 sections, 76 checkboxes |
| Farmer Order Products plan / checklist | 898 / 104 | 26 sections, 80 checkboxes |
| Supplier Details plan / checklist | 906 / 115 | 26 sections, 89 checkboxes |

**Total: 7,321 lines of implementation documentation at first reading + the original Word document, cross-checked against both repositories.** (The folder now totals 7,325 lines: this blueprint added four pointer lines to `00`, `02` and `04` — see Appendix B — and no content line was removed.)

**Plan-reference legend** (section numbers in §2 and throughout this document point into these files):

| Code | File |
|---|---|
| **PP** | `features/produce-purchase/produce-purchase-implementation-plan.md` |
| **BBC** | `features/buyer-buy-commodity/buyer-buy-commodity-implementation-plan.md` |
| **OSS** | `features/order-stock-from-supplier/order-stock-from-supplier-implementation-plan.md` |
| **FOP** | `features/farmer-order-products/farmer-order-products-implementation-plan.md` |
| **SD** | `features/supplier-details/supplier-details-implementation-plan.md` |
| *-checklist* | the matching `*-checklist.md` in the same folder |

### 0.3 What this blueprint adds beyond the existing set

1. A single **feature → frontend module → backend module → tables → APIs** map for all 27 features (§2).
2. A **producer/consumer contract matrix** and an explicit list of *pairs that look related but are not* (§3).
3. **Seven end-to-end workflows** with sequence diagrams, cancellation/rejection/edit paths and permission gates (§5).
4. **Data-ownership contracts per entity**, including lifecycle, uniqueness and tenant rules (§6).
5. **Component integration contracts** with the ten required attributes per component (§7).
6. **Frontend and backend integration contracts** — tag invalidation map, endpoint catalogue, cross-feature service interfaces (§8, §9).
7. **Transaction boundaries and posting rules** per operation (§10).
8. **Ten phases** with gates, prerequisites and completion conditions (§12).
9. A **copy-paste implementation instruction template** for an AI assistant (§13).
10. A **cross-feature test scenario catalogue** (§14).

### 0.4 Verified environment (source-checked, with one correction to the brief)

| Layer | Actual, verified | Evidence |
|---|---|---|
| Frontend | React `19.3.1`, TypeScript, Vite, Tailwind CSS `4.3.4` (`@tailwindcss/vite`), `react-router-dom` `7.18.5` with `createBrowserRouter` | `package.json`, `src/app/router/index.tsx` |
| FE state | Redux Toolkit `2.14`, RTK Query on a single `baseApi` with `injectEndpoints`, slices: `auth`, `ui`, `sync`, `demoValidation`; separate `geocodingApi`, `ifscApi` | `src/app/store/rootReducer.ts`, `src/app/store/index.ts` |
| **Redux Persist** | **Not installed and not used.** The brief lists it, but there is no dependency and no `persistReducer`/`PersistGate` in the source. Persistence today is: HttpOnly auth cookies (server), in-memory slices, and an IndexedDB offline module (`src/shared/offline/db.ts`) | `package.json`, `grep redux-persist` → no matches |
| Forms | `react-hook-form` `7.91`, Zod `4.6`, `useFpcForm` + `ValidationModeProvider` + `demoValidationSlice` (demo switch that suppresses *blocking*, never the schema) | `src/shared/forms/useFpcForm.ts`, `src/shared/slices/demoValidationSlice.ts` |
| Tests | Vitest `5.1`, Testing Library, **MSW `3.0.8` available and already used** in 3 test files | `package.json`, `src/features/onboarding/pages/RegistrationFlowsEndToEnd.test.tsx` |
| Backend | ASP.NET Core `net10.0`, C# 14, EF Core + `Npgsql.EntityFrameworkCore.PostgreSQL`, PostgreSQL, Hangfire (`Hangfire.PostgreSql`) | `Fpc.Api.csproj`, `Fpc.Infrastructure.csproj` |
| BE layering | `Fpc.Api` → `Fpc.Application` → `Fpc.Domain` → `Fpc.Infrastructure`; one controller per resource in `Controllers/V1`; services by feature in `Fpc.Infrastructure/Features/<Feature>/`, split by concern (`StoreService{,.Queries,.Workflows}`) | `src/*/` |
| Tenancy | `IMustHaveTenant` + `ITenantContext` + PostgreSQL RLS policy `fpc_tenant_isolation_policy`; `[AllowCrossTenant]` for TsfAdmin reads | migrations `20261107063758_InitialCreate_Foundation`, `20261127115038` |
| Cross-cutting | `BaseEntity`, `IAuditableEntity`, `ISoftDeletableAudit`, `IApprovableEntity` + `ApprovalStatus`, `ApprovalHistory`, `AuditLog`, `IdempotencyRecord`, outbox, `ApiResponse<T>`, `PagedResult<T>` | `Fpc.Domain`, `Fpc.Application/Common` |
| AuthZ | `Permissions` constants + `[RequirePermission]` + handler; **only `FpcAdmin` and `TsfAdmin` are allowed roles**; `Accountant` is seeded with no permissions | `Fpc.Application/Common/Security/Permissions.cs` |
| Frontend roles | `fpc-admin` (full routes), `tsf-admin` (full routes), **`farmer` = layout + stub `farmerRoutes` that the router never imports** | `src/roles/farmer/routing/index.tsx`, `src/app/router/index.tsx` |
| Frontend `ApiResponse<T>` | Declared **three times** (`features/auth/api/authApi.ts`, `features/fpc/api/fpcApi.ts`, `features/onboarding/api/fpcInvitationApi.ts`); `PagedResult<T>` is shared in `src/shared/types/pagination.types.ts` | `grep interface ApiResponse` |

**Consequences of the two corrections:**

- Do **not** introduce `redux-persist` to "match the brief". Persist nothing new client-side; server state is the source of truth (see invariant I-09).
- Do **not** assume a farmer-facing portal exists. Flow 04 screens must be delivered inside `fpc-admin` unless a decision explicitly authorises a farmer portal, because `farmerRoutes` is not mounted.

### 0.5 Terminology used throughout

| Term | Meaning |
|---|---|
| **P** | platform layer: auth, tenancy/RLS, permissions, masters (farmer, commodity, store, partner), letterhead, print shell, approval vocabulary |
| **M1–M8** | shared engines (§1.7): money/GST, units, documents, approval+posting, stock, party ledger, wallet/holds, sequences |
| **F01–F27** | the 27 features from `00` §1 (stable IDs) |
| **Flow 01–05** | Produce Purchase, Buyer Buy Commodity, Order Stock from Supplier, Farmer Order Products, Supplier Management |
| **W1–W7** | the seven end-to-end workflows in §5 |
| **P0–P9** | implementation phases in §12 |
| **C** / **R** / **Q** | confirmed / recommendation / clarification (audit status convention) |
| **proposed** | does not exist in either repository; must be built exactly as specified or renegotiated |

---

## 1. Application architecture overview

### 1.1 Frontend architecture (verified)

```
src/
├─ app/
│  ├─ api/            baseApi.ts · baseQueryWithReauth.ts · tagTypes.ts · errorMiddleware.ts
│  ├─ router/         index.tsx (createBrowserRouter; tsfAdminRoutes + fpcAdminRoutes only)
│  ├─ store/          index.ts · rootReducer.ts · hooks.ts
│  └─ providers.tsx   Redux Provider → Notification → GlobalLoading → offlineDb.init
├─ roles/
│  ├─ fpc-admin/      layout/ · routing/index.tsx · features/<area>/pages/*.tsx
│  ├─ tsf-admin/      layout/ · routing/
│  └─ farmer/         layout/ · routing (stub, not mounted)
├─ features/          auth · business-partners · farmers · farmer-surveys · fpc · identity
│                     locations · onboarding · shareholders · stores · user
├─ shared/
│  ├─ api/endpoints/  one URL-constant module per resource + index.ts
│  ├─ components/     30 primitives + identity/ · security/ · wizard/ · index.ts barrel
│  ├─ forms/          useFpcForm · useApiErrorHandler · apiErrors · FormServerError · wizard/
│  ├─ hooks/          usePaginationState · useDebouncedValue · useInfiniteSelectOptions
│  ├─ layout/         AppLayout · AppHeader · AppSidebar · navigation.config.ts
│  ├─ slices/         uiSlice · syncSlice · demoValidationSlice
│  ├─ offline/        IndexedDB db + network monitor
│  └─ utils/          cn · date formatters · financialYear · idempotentUpload · lazyWithRetry
├─ pages/             login / 2FA / password pages
└─ styles/            tokens · semantic · components · base · print*.css
```

**Rules that follow from this layout (non-negotiable):**

1. A new feature is `src/features/<domain>/` (types, api, schemas, components, hooks) **plus** `src/roles/fpc-admin/features/<domain>/pages/` for route-mounted pages. Both layers exist today (`stores`, `business-partners`, `farmers` follow it).
2. URLs never live in components. Every resource gets `src/shared/api/endpoints/<resource>.endpoints.ts` and an `index.ts` barrel entry.
3. All HTTP goes through RTK Query endpoints injected into `baseApi`. No `fetch`, no `axios`, no second API slice for transactional data.
4. Route registration happens in `src/roles/fpc-admin/routing/index.tsx` using `lazyWithRetry`; navigation entries go in `src/shared/layout/navigation.config.ts` under the existing `FpcAdmin` → `Business Operations` group (or a new group, added once).
5. Pages composed from shared primitives; no page-local re-implementation of `Table`, `Modal`, `Select`, `DatePicker`, `ConfirmationModal`, `Pagination`.

### 1.2 Backend architecture (verified)

```
Fpc.Api/
├─ Controllers/V1/    Auth · BusinessPartners · Buyers · Catalog · EmailVerification ·
│                     FarmerDocuments · Farmers · FarmerSurveys · FpcInvitations · Fpcs ·
│                     Identity · Locations · MemberBankAccounts · Persons · Shareholders ·
│                     Stores · Suppliers
├─ Security/          RequirePermissionAttribute · PermissionAuthorizationHandler · PolicyNames
└─ Middleware/        tenant resolution, error handling, idempotency

Fpc.Application/
├─ Common/{Models,Interfaces,Security}/   ApiResponse<T> · PagedResult<T> · ITenantContext ·
│                                         ICurrentUserService · Permissions
└─ Features/<Area>/                        I<Area>Service + Dtos/

Fpc.Domain/
├─ Common/            BaseEntity · IMustHaveTenant · IAuditableEntity · ISoftDeletableAudit · IApprovableEntity
├─ Entities/          Farmer · FarmerBankAccount · FarmerSurvey(+Children) · StoreEntities ·
│                     BusinessPartnerEntities · BusinessCatalogEntities · Fpc · FpcDocument · …
└─ Enums/             ApprovalStatus · ItemKind · StoreType · …

Fpc.Infrastructure/
├─ Features/<Area>/   <Area>Service.cs · .Queries.cs · .Workflows.cs
├─ Persistence/       FpcDbContext · Configurations/*.cs (one per aggregate)
└─ Migrations/        timestamped; RLS applied per tenant table
```

**Rules that follow (non-negotiable):**

1. New domain aggregate → new file in `Fpc.Domain/Entities/`, one configuration class in `Persistence/Configurations/`, registered `DbSet` + `IEntityTypeConfiguration` — never inline `OnModelCreating` bloat.
2. Service interface in `Fpc.Application/Features/<Area>/I<Area>Service.cs`; implementation in `Fpc.Infrastructure/Features/<Area>/`; split partials by concern once a service exceeds ~400 lines.
3. Controllers are thin: validate → call service → `Success(...)`/`Failure(...)` from `BaseApiController`. No business logic, no `DbContext` in controllers.
4. Every tenant table gets `fpc_id` + `IMustHaveTenant` + RLS policy (copy the stores/partners migration pattern) **in the same migration** that creates it.
5. Money `numeric(18,2)`, rates `numeric(18,4)`, quantities `numeric(18,3)`, all with explicit `HasPrecision`.
6. All new permissions are added in **three** seed sites plus the `Permissions` constants (§9.7) or the endpoint is unreachable.

### 1.3 Request lifecycle (the path every feature must follow)

```mermaid
flowchart LR
  A["Page (roles/fpc-admin/features/&lt;area&gt;/pages)"] --> B["Feature hook / RHF form<br/>useFpcForm + Zod"]
  B --> C["RTK Query endpoint<br/>baseApi.injectEndpoints"]
  C --> D["baseQueryWithReauth<br/>HttpOnly cookies + CSRF/headers"]
  D --> E["ASP.NET Core<br/>[Authorize] + [RequirePermission]"]
  E --> F["Controller<br/>BaseApiController"]
  F --> G["Application interface<br/>I&lt;Area&gt;Service"]
  G --> H["Infrastructure service<br/>+ ITenantContext"]
  H --> I["EF Core / Npgsql<br/>PostgreSQL RLS"]
  I --> J["ApiResponse&lt;T&gt; / ProblemDetails"]
  J --> K["Component state<br/>loading / error / empty / success"]
  K --> L["Cache invalidation<br/>providesTags / invalidatesTags"]
```

### 1.4 Identity, tenancy and authorization chain

| Step | Mechanism | Where |
|---|---|---|
| Session | HttpOnly access + refresh cookies (`__Host-fpc-access`, `__Secure-fpc-refresh`), `credentials: 'include'` | `baseQueryWithReauth.ts` |
| Active role | `authSlice` (`isAuthenticated`, `initialized`, `activeRole`) drives `AuthGuard`/`RoleGuard` | `src/features/auth/slices/authSlice.ts`, `src/shared/guards/` |
| Active FPC | membership + `ICurrentUserService.ActiveFpcId`; `OrganizationSwitcher` changes it | backend `ICurrentUserService`, `OrganizationSwitcher.tsx` |
| Tenant filter | `ITenantContext` sets `app.fpc_id`; RLS policy enforces row visibility | `FpcDbContext`, migrations |
| Permission | `[RequirePermission(Permissions.X.Y)]` → handler checks role permissions | `Fpc.Api/Security` |
| Cross-tenant read | `[AllowCrossTenant]` on TsfAdmin read endpoints only | `StoresController`, `BusinessPartnersController` |
| PII reveal | `Permissions.Pii.Reveal` + audit event (`PiiRateLimitEvent`, reveal audit) | `security/` components, `PiiRateLimitEvent` |

**Hard constraint:** operational writes (purchases, stock, ledger, payments) are `FpcAdmin`-only unless a decision enables another role. `TsfAdmin` may read across tenants but must not mutate FPC operational data.

### 1.5 What exists vs what every transaction flow needs

| Capability | Exists today | Needed by | Blueprint verdict |
|---|---|---|---|
| Farmer master, bank accounts, KYC | ✅ | F01, F04, F06–F11 | reuse |
| Commodity master (`ItemKind`: PRODUCE / INPUT_SUPPLY) | ✅ | F01, F02, F03, F15, F20 | reuse (read-only) |
| Store master (`Retail`/`Warehouse`/`CollectionCentre`) | ✅ | F01, F03, F12, F16, F19, F21 | reuse; "godown" mapping is a **decision** (§15) |
| Business Partner + Buyer + Supplier + encrypted bank + documents | ✅ | F02, F03, F05, F12–F14, F23–F27 | reuse; **no second organisation table** |
| Approval vocabulary + history + audit | ✅ | F01–F05 | reuse for approval only |
| Idempotency records | ✅ | all money/stock mutations | reuse |
| Document storage + print shell + letterhead | ✅ (`FpcDocument`, `PrintPortal`, `print-document.css`, `useFpcLetterhead`) | F03, F14, F17, F22, F27 | reuse |
| Money/GST/rounding/words engine | ❌ | 24 features | **M1** new |
| Unit model incl. quintal | ❌ (survey enum only) | F01, F02, F03, F04 | **M2** new |
| Document numbering per FPC | ❌ | F02, F03, F04, F05, F12 | **M8** new |
| Stock ledger + balances | ❌ | F01, F02, F03, F04, F15, F20 | **M5** new |
| Party ledger (farmer + supplier) | ❌ | F01, F04, F05, F07–F10, F25, F27 | **M6** new |
| Wallet + holds | ❌ | F04, F07, F09, F10, F21, F22 | **M7** new |
| Input product catalogue (SKU, price, GST, batch) | ❌ | F03, F04, F05, F15, F16, F20, F21, F24 | new, owned by F03 |
| Produce SKU/grade/selling price | ❌ | F02, F12–F14 | new, owned by F02 (decision) |
| Supplier invoices / payments / statements | ❌ | F05, F23–F27 | new, owned by F05 |
| Buyer receivables | ❌ (excluded by the source document) | — | out of scope, recorded |

### 1.6 Module map for everything still to be built

| Module | Frontend | Backend | Introduced by |
|---|---|---|---|
| Procurement | `src/features/procurement/*` + `roles/fpc-admin/features/procurement/pages/*` | `Controllers/V1/PurchasesController` · `Application/Features/Procurement` · `Infrastructure/Features/Procurement` | F01–F05 |
| Farmer finance | `src/features/farmer-finance/*` + pages | `FarmerLedgerController` · `Features/FarmerFinance` | F07–F11 |
| Inventory | `src/features/inventory/*` (read models, stock views) | `InventoryController` · `Features/Inventory` | M5 consumers |
| Input catalogue | `src/features/input-catalog/*` | `InputProductsController` · `Features/InputCatalog` | F03/F15 |
| Supplier procurement | `src/features/supplier-procurement/*` + pages | `PurchaseOrdersController` · `GoodsReceiptsController` · `Features/SupplierProcurement` | F16–F19 |
| Sales | `src/features/sales/*` + pages | `SalesOrdersController` · `Features/Sales` | F12–F14 |
| Farmer purchases | `src/features/farmer-purchases/*` + pages | `FarmerPurchasesController` · `Features/FarmerPurchases` | F20–F22 |
| Supplier finance | extend `src/features/business-partners/*` (profile tabs) + `src/features/supplier-finance/*` | `SupplierLedgerController` · `SupplierPaymentsController` · `Features/SupplierFinance` | F23–F27 |
| Platform engines | `src/shared/{components,utils,hooks}` additions only | `Features/Platform/{Numbering,Money,Units,Stock,PartyLedger,Wallet,Documents}` | M1–M8 |

**Naming discipline:** module = business domain, not flow number. Do not create `flow01/`, `flow02/`.

### 1.7 Platform invariants — the constitution

Every feature implementation must satisfy all of these. Violating one is an architectural defect even if the feature "works".

| ID | Invariant | Enforced by |
|---|---|---|
| **I-01** | Exactly **one writer per table**. Cross-feature writes go through the owner's service | service boundaries + code review (see §6.1) |
| **I-02** | **One stock ledger + one balance table** (`inventory_stock_ledger` / `inventory_stock_balances`) discriminated by `stock_domain` | `IStockPostingService` only |
| **I-03** | **One party ledger** (`party_ledger_entries`) with `party_type` `Farmer`/`Supplier` | `IPartyLedgerService` only |
| **I-04** | **One `PaymentMethod` enum** (`FarmerWallet`, `Cash`, `Upi`, `BankTransfer`) | `Fpc.Domain/Enums` |
| **I-05** | **Status dimensions never collapse**: approval ≠ delivery/receipt ≠ settlement ≠ payment | one enum per dimension (§6.4) |
| **I-06** | **Snapshot on submit**: names, rates, GST %, computed amounts, addresses frozen on the document/line | posting service writes snapshot columns |
| **I-07** | **Server calculates**: totals, GST, rounding, words, balances, availability. Client previews only | API returns computed values; client never persists its own |
| **I-08** | **Idempotency on every money/stock mutation** (submit, approve, reject, issue, receive, pay, withdraw) | `IdempotencyRecord` + client `Idempotency-Key` |
| **I-09** | **No new client state library**; no persisted server state. Redux holds session/UI only | `rootReducer` review |
| **I-10** | **Tenant isolation is a database guarantee**, not a query convention | `fpc_id` + RLS in the same migration |
| **I-11** | **No duplicate organisation, product or stock tables** | Business Partner = buyer + supplier; one catalogue for inputs; two SKU models documented (§6.5) |
| **I-12** | **Money never moves without a ledger row**, and stock never moves without a ledger row — in the same transaction as the document | posting services |
| **I-13** | **Balances are derived, never typed.** `on_hand` and `running_balance` are maintained by the posting service only | services |
| **I-14** | **Documents are numbered once, inside the creating transaction**; numbers are never reused or edited | `IDocumentNumberService` |
| **I-15** | **Permissions are declared once and seeded in all three sites** | §9.7 checklist |
| **I-16** | **Existing UI/UX is preserved**: shared components gain opt-in props only; no restyling of farmer, store, buyer, supplier or shareholder screens | `01` §7 |

---

## 2. Complete feature inventory

### 2.1 All 27 features, their modules and their data

Routes marked **(existing)** are mounted today; every other route is **proposed** and must be added exactly as shown (or the deviation recorded).

| ID | Feature | Flow | Frontend route (proposed unless noted) | Frontend module | Backend controller / service | Primary tables | Plan ref |
|---|---|---|---|---|---|---|---|
| F01 | Procurement purchase entry | 01 | `/fpc/procurement/purchases/new` | `features/procurement/*` + role pages | `PurchasesController` · `ProcurementService` | `purchase_vouchers`, `purchase_voucher_lines` | PP §4, §10–§13 |
| F02 | Purchase review & submit | 01 | `/fpc/procurement/purchases/:voucherId/review` | same | same (+ `SubmitAsync`) | + `fpc_document_sequences` | PP §4, §12 |
| F03 | Purchase document / receipt | 01 | `/fpc/procurement/purchases/:voucherId/document` (modal + print route) | `features/procurement/documents` | same (`GetDocumentAsync`) | voucher snapshot columns | PP §4.3, §12 |
| F04 | Purchase approval queue | 01 | `/fpc/procurement/approvals` | `features/procurement/approvals` | `PurchaseApprovalsController` · `ProcurementApprovalService` | `approval_history` | PP §4.4–4.7 |
| F05 | Approval posting (no screen) | 01 | — | — | `ProcurementPostingService` + M5/M6/M7 | `inventory_stock_ledger`, `inventory_stock_balances`, `party_ledger_entries` | PP §12.4–12.5 |
| F06 | Farmer individual overview | 01 | `/fpc/farmers/:farmerId/overview` | `roles/fpc-admin/features/farmers/pages` | `FarmersController` (existing) | `farmers`, `farmer_surveys`, `farmer_documents` | PP §5 |
| F07 | Farmer transactions | 01 | `/fpc/farmers/:farmerId/transactions` | `features/farmer-finance` | `FarmerFinanceController` · `FarmerFinanceQueryService` | reads `purchase_vouchers`, `party_ledger_entries` | PP §6 |
| F08 | Farmer account ledger | 01 | `/fpc/farmers/:farmerId/ledger` | `features/farmer-finance` | same (`GetLedgerAsync`) | `party_ledger_entries` | PP §7 |
| F09 | Withdrawal history | 01 | `/fpc/farmers/:farmerId/withdrawals` | `features/farmer-finance/withdrawals` | `WithdrawalsController` · `WithdrawalService` | `withdrawal_requests` | PP §8 |
| F10 | New withdrawal request | 01 | `/fpc/farmers/:farmerId/withdrawals/new` | same | same (`CreateAsync`) | `withdrawal_requests`, `farmer_wallet_holds` | PP §9 |
| F11 | Registered bank accounts | 01 | `/fpc/farmers/:farmerId/bank-accounts` | existing `MemberBankAccountsSection` + role page | `MemberBankAccountsController` (existing) | `farmer_bank_accounts` | PP §10 |
| F12 | Buyer sale entry | 02 | `/fpc/sales/orders/new` | `features/sales/*` | `SalesOrdersController` · `SalesOrderService` | `sales_orders`, `sales_order_lines` | BBC §4, §10–§13 |
| F13 | Buyer order review & submit | 02 | `/fpc/sales/orders/:orderId/review` | same | same (`SubmitAsync`) | + sequences, `stock_reservations` | BBC §5, §12 |
| F14 | Sales document | 02 | `/fpc/sales/orders/:orderId/document` | `features/sales/documents` | same (`GetDocumentAsync`) | order snapshot | BBC §6 |
| F15 | Input catalogue & cart | 03 | `/fpc/input-catalog` | `features/input-catalog/*` | `InputProductsController` · `InputCatalogService` | `input_products`, `input_product_batches`, `inventory_stock_balances` | OSS §3, §12 |
| F16 | Supplier PO checkout | 03 | `/fpc/supplier-procurement/checkout` | `features/supplier-procurement/*` | `PurchaseOrdersController` · `PurchaseOrderService` | `purchase_orders`, `purchase_order_lines` | OSS §4, §14 |
| F17 | Supplier PO document | 03 | `/fpc/supplier-procurement/orders/:orderId/document` | `features/supplier-procurement/documents` | same (`GetDocumentAsync`) | PO snapshot | OSS §5 |
| F18 | Purchase order tracking | 03 | `/fpc/supplier-procurement/orders` | `features/supplier-procurement/orders` | same (`GetPagedAsync`) | `purchase_orders` | OSS §6 |
| F19 | Goods receipt & inward stock | 03 | `/fpc/supplier-procurement/orders/:orderId/receive` | `features/supplier-procurement/receipts` | `GoodsReceiptsController` · `GoodsReceiptService` | `goods_receipts`, `goods_receipt_lines`, stock pair | OSS §7, §13 |
| F20 | Farmer input catalogue & cart | 04 | `/fpc/farmer-purchases/new` | `features/farmer-purchases/*` | `InputProductsController` (read) + `FarmerPurchasesController` | reads catalogue + input stock | FOP §3, §12 |
| F21 | Farmer purchase review / issue | 04 | `/fpc/farmer-purchases/:purchaseId/review` | same | `FarmerPurchasesController` · `FarmerPurchaseService` | `farmer_purchases`, `farmer_purchase_lines`, stock pair, ledger | FOP §4, §13 |
| F22 | Farmer issue document & wallet posting | 04 | `/fpc/farmer-purchases/:purchaseId/document` | `features/farmer-purchases/documents` | same (`GetDocumentAsync`) | purchase snapshot + ledger row | FOP §5 |
| F23 | Supplier overview | 05 | `/fpc/suppliers/:supplierId` **(existing page)** | `features/business-partners/*` (extend) | `SuppliersController` (existing) + `SupplierFinanceQueryService` | `business_partners`, `suppliers`, aggregates | SD §4.1, §13 |
| F24 | Supplier purchase history | 05 | `/fpc/suppliers/:supplierId/purchase-history` | `features/supplier-finance/history` | `SupplierFinanceController` | reads `purchase_orders`, `goods_receipts` | SD §4.2 |
| F25 | Supplier ledger (payables) | 05 | `/fpc/suppliers/:supplierId/ledger` | `features/supplier-finance/ledger` | `SupplierLedgerController` · `SupplierLedgerService` | `supplier_invoices`, `party_ledger_entries` | SD §4.3, §17 |
| F26 | Supplier bank account & payments | 05 | `/fpc/suppliers/:supplierId/bank-accounts` | `features/supplier-finance/payments` | `SupplierPaymentsController` · `SupplierPaymentService` | `supplier_payments`, `business_partner_bank_accounts` | SD §4.4 |
| F27 | Supplier account statement | 05 | `/fpc/suppliers/:supplierId/statement` | `features/supplier-finance/statement` | `SupplierStatementsController` | reads ledger + payments; statement number | SD §4.5 |

### 2.2 Inventory by flow, with screens and readiness

| Flow | Features | Screens | Docs ready | Code exists | Blocked by |
|---|---|---|---|---|---|
| 01 Produce Purchase | F01–F06 (+F07–F11 finance) | 10 | ✅ | ❌ none | 5 decisions + M1/M2/M5/M6/M8 |
| 02 Buyer Buy Commodity | F12–F14 | 3 | ✅ | ❌ none | F05 posting, produce SKU model, reservation timing |
| 03 Order Stock from Supplier | F15–F19 | 5 | ✅ | ❌ none (supplier master exists) | input catalogue ownership, PO vs inward numbering, store mapping |
| 04 Farmer Order Products | F20–F22 | 3 | ✅ | ❌ none (farmer master exists) | F03 catalogue + F01 ledger + stage model + portal decision |
| 05 Supplier Management | F23–F27 | 5 | ✅ | ⚠️ profile + bank + documents exist; finance does not | F03 receipts, ledger service, invoice source |

### 2.3 Cross-cutting capabilities and their first consumer

| Capability | Engine | First feature that needs it | Cannot be retrofitted cheaply because |
|---|---|---|---|
| Money, GST, rounding, amount-in-words | M1 | F01 | amounts are snapshotted onto documents and ledgers; changing rounding later rewrites history |
| Units + conversions (kg/quintal/bag/litre) | M2 | F01 | quantity in base unit is stored per stock row |
| Document numbers | M8 | F02 | numbers appear on printed documents and ledger references |
| Approval + posting + idempotency | M4 | F04/F05 | posting writes stock and money atomically |
| Stock ledger + balances | M5 | F01 (draft availability), F05 (inward) | four posting sources share it |
| Party ledger | M6 | F05 | two party types share it |
| Wallet + holds | M7 | F10/F22 | available balance formula must be single |
| Document generation/print | M3 | F03 | five document types share one shell |

### 2.4 What each feature is *not* allowed to do

| Feature | Prohibited | Reason |
|---|---|---|
| any | write `inventory_stock_ledger` / `inventory_stock_balances` directly | I-02; breaks balance maths |
| any | write `party_ledger_entries` directly | I-03; breaks running balance |
| F02/F13 | reuse `ApprovalStatus` for delivery state | I-05 |
| F03/F04 | create a second input/commodity product table | I-11 |
| F05 | create supplier identity, purchase rows or stock | it is a finance/aggregate flow |
| F12 | deduct produce stock without a reservation or posting rule | stock could be sold twice |
| F19/F21 | update `purchase_orders.status` manually | status is derived from receipts |
| F23–F27 | compute totals client-side from raw lists | I-07; five screens must agree |
| all | add a new state library, API client, form library or ORM | I-09, brief §3 |

---

## 3. Feature integration matrix

### 3.1 Producer → consumer contracts (asset level)

The matrix is expressed by **shared asset**, because that is where integration actually happens. Reading a producer's table directly is forbidden; reading its **API/service** is the contract.

| Shared asset | Producer (single writer) | Consumers | Contract (how they read it) | State |
|---|---|---|---|---|
| `farmers`, `farmer_bank_accounts` | existing Farmers feature | F01, F04, F06–F11, F20–F22 | existing `/farmers`, `/member-bank-accounts` reads | ✅ exists |
| `business_partners` + roles + `suppliers` + `buyers` | existing Business Partners feature | F02, F03, F05, F12–F14, F16, F23–F27 | `/business-partners`, `/suppliers`, `/buyers` reads | ✅ exists |
| `stores` | existing Stores feature | F01, F03, F12, F16, F19, F21 | `/stores` reads | ✅ exists |
| `commodities` | existing Catalog feature | F01, F02, F03, F12, F15, F20 | `/catalog/commodities` reads | ✅ exists |
| `input_products` + batches + supplier links | **F03** | F04, F15, F16, F20, F21, F24 | `GET /input-products`, `GET /input-products/{id}/availability` | proposed |
| produce SKU / grade / selling price | **F02** (`sales_product_skus`) | F12–F14 | `GET /sales-products` | proposed — **decision D-02** |
| `inventory_stock_balances` | **M5 posting service** (written via F01/F02/F03/F04) | F12, F15, F18, F20, F21, F23, F24 | `IStockAvailabilityReader` / `GET /inventory/availability` | proposed |
| `inventory_stock_ledger` | **M5** | F07, F08, F24, audits | `GET /inventory/movements` (read-only) | proposed |
| `party_ledger_entries` | **M6** | F07, F08, F09, F10, F21, F22, F25, F27 | `GET /party-ledger/{partyType}/{partyId}` | proposed |
| `farmer_wallet_holds` | **M7** (F10 creates, F09/F10 read) | F10, F22 | included in `GET /farmers/{id}/balance` | proposed |
| `purchase_vouchers` | **F01/F02** | F03, F04, F05, F07, F08, F24 (indirect) | `GET /purchases/{id}`, list endpoints | proposed |
| `purchase_orders` + lines | **F16** | F17, F18, F19, F24, F25 | `GET /purchase-orders/{id}` | proposed |
| `goods_receipts` + lines | **F19** | F24, F25 (invoice reference) | `GET /goods-receipts` | proposed |
| `supplier_invoices` | **F25** | F23, F26, F27 | `GET /supplier-invoices` | proposed |
| `supplier_payments` | **F26** | F23, F25, F27 | `GET /supplier-payments` | proposed |
| `sales_orders` + lines | **F12/F13** | F14 | `GET /sales-orders/{id}` | proposed |
| `farmer_purchases` + lines | **F21** | F22 | `GET /farmer-purchases/{id}` | proposed |
| `withdrawal_requests` | **F10** | F09 | `GET /withdrawals` | proposed |
| `fpc_document_sequences` | **M8** | all document creators | service call only (never read directly) | proposed |
| `approval_history` / `audit_logs` | existing | F04, F05, all | existing audit reads | ✅ exists |
| Generated documents | **M3** (per document type) | print/download in every flow | `GET/<resource>/{id}/document` returns snapshot DTO | proposed |

### 3.2 Direct feature-to-feature edges (the only permitted ones)

| # | Edge | Type | Contract | If the producer is missing/changed |
|---|---|---|---|---|
| E-01 | F02 → F01 | data | submitted voucher created by F01 | F02 cannot exist without the F01 draft model |
| E-02 | F03 → F02 | data | voucher snapshot | document renders stale snapshot by design |
| E-03 | F04 → F02 | data | submitted vouchers list | empty queue, not an error |
| E-04 | F05 → F04 | data + service | approved voucher + `IStockPostingService` + `IPartyLedgerService` | approval succeeds but nothing posts → **must be one transaction** |
| E-05 | F07/F08 → F05 | data | posted ledger/voucher rows | screens show empty periods |
| E-06 | F09 → F10 | data | withdrawal requests | history empty |
| E-07 | F10 → F08 | read model | available balance from ledger service | withdrawal must fail closed (`409`), never guess |
| E-08 | F10 → F11 | data | verified bank accounts | withdrawal disabled with reason |
| E-09 | F12/F13 → F05 | stock read | availability of produce lots | sale entry disabled when no stock |
| E-10 | F12 → produce SKU | master | price/grade | cannot price a line |
| E-11 | F16 → F15 | client state | cart lines | checkout empty |
| E-12 | F16 → F03 | master | supplier, store, sequences | cannot number a PO |
| E-13 | F19 → F18 | data | PO + lines to receive | receive action disabled |
| E-14 | F19 → M5 | service | inward posting | receipt saved but stock missing → **atomic** |
| E-15 | F20 → F03 | master + stock | catalogue, price, availability | catalogue empty |
| E-16 | F21 → M5/M6 | service | outward posting + wallet debit | issue must be atomic or nothing |
| E-17 | F21 → F20 | client state | cart | no lines |
| E-18 | F24 → F16/F19 | data | POs, receipts, items | history empty |
| E-19 | F25 → F24 + M6 | data + service | purchase value + ledger rows | ledger cannot post a credit |
| E-20 | F26 → existing BP bank + F25 | data | verified account + outstanding | payment blocked without verification |
| E-21 | F27 → F25/F26 | data | ledger + payments for period | statement empty |
| E-22 | F23 → F24/F25 | aggregates | period totals | KPI cards show zero with caption |

**Read-only edges that must never become writes:** F07/F08/F09/F18/F23/F24/F27 never mutate producer data. A "fix balance" action on a statement screen is forbidden; corrections are new ledger entries with a reference.

### 3.3 Pairs that look related but are **not** connected

Recorded to stop implementers inventing integration.

| Pair | Why not connected | Consequence |
|---|---|---|
| F02 (buyer sale) ↔ F04 (farmer purchase) | opposite directions, different parties, different stock domains | no shared table beyond stock/ledger services |
| F12/F13 (sales) ↔ F15/F16 (supplier PO) | produce out vs inputs in | no shared catalogue; both use different SKU models |
| F05 (approval posting) ↔ F25 (supplier ledger) | farmer credit vs supplier payable | share `party_ledger_entries` only, via service |
| F06 (farmer overview) ↔ F07 (transactions) | overview is profile + registration evidence | F06 shows no financial totals (unless F07 API is reused explicitly) |
| F23 (supplier overview) ↔ F01 (produce purchase) | procurement from farmers is not a supplier purchase | never show farmer purchases in supplier history |
| F26 (supplier payments) ↔ F04 (farmer issue) | supplier NEFT vs farmer wallet/cash | `PaymentMethod` vs supplier payment mode are separate vocabularies |
| F18 (PO tracking) ↔ F12 (sales orders) | inbound POs vs outbound orders | separate status enums |
| F15 catalogue ↔ F12 sale entry | inputs vs produce | no shared product picker |
| F09/F10 withdrawals ↔ F26 supplier payments | farmer money out vs supplier money out | separate tables, separate sequences |

### 3.4 Integration rules by boundary type

| Boundary | Rule |
|---|---|
| **Feature → master data** | read-only via existing endpoints; never cache master records in a feature table except as a snapshot on a submitted document |
| **Feature → stock** | call `IStockPostingService` inside your transaction; read availability via `IStockAvailabilityReader`; never compute on-hand from movements |
| **Feature → money** | call `IPartyLedgerService`; read balances from the service; never sum ledger rows in SQL per screen |
| **Feature → numbering** | call `IDocumentNumberService.NextAsync(documentType)`; never build a number from `COUNT(*)` |
| **Feature → documents** | ask your own service for a `DocumentDto` snapshot; render with `DocumentPreviewModal`; never re-query masters at print time |
| **Feature → feature list** | use the producer's list endpoint with filters; do not join another feature's tables in your query service |
| **Feature → UI cache** | invalidate the tags the producer declares (§8.3); do not refetch everything |

---

## 4. Feature dependency graph

### 4.1 Graph (verified edges only)

```mermaid
flowchart TD
  P["P — platform: auth · RLS · permissions · masters · letterhead · print · approval"]
  subgraph Tier1["Shared engines (build first)"]
    M1["M1 money/GST/words"]
    M2["M2 units"]
    M3["M3 documents"]
    M4["M4 approval + posting"]
    M5["M5 stock ledger"]
    M6["M6 party ledger"]
    M7["M7 wallet/holds"]
    M8["M8 sequences"]
  end
  P --> Tier1
  M1 --> F01
  M2 --> F01
  M8 --> F02
  F01 --> F02 --> F03
  F02 --> F04 --> F05
  M4 --> F05
  M5 --> F05
  M6 --> F05
  F05 --> F07 --> F08
  F08 --> F10
  F11 --> F10
  F10 --> F09
  F05 --> F12 --> F13 --> F14
  M5 --> F12
  F03cr["F03 catalogue (input)"] --> F15 --> F16 --> F17
  F16 --> F18 --> F19
  M5 --> F19
  F03cr --> F20
  F19 --> F20
  F20 --> F21 --> F22
  M6 --> F21
  F19 --> F24
  F16 --> F24
  F24 --> F25 --> F27
  F26 --> F27
  F25 --> F23
  F24 --> F23
  F06["F06 farmer overview"]
```

*(F03 in this graph is the **input catalogue**, i.e. features F15–F19 of flow 03. It is drawn as `F03cr` to avoid confusion with flow-01 F03, the purchase document.)*

### 4.2 Layers and critical path

| Layer | Features | Can start when |
|---|---|---|
| L0 platform | M1–M8 + shared UI backlog | immediately (phase P0) |
| L1 | F01, F06 | M1, M2, M8, masters |
| L2 | F02, F03 | F01 |
| L3 | F04, F05 | F02 + M4/M5/M6 |
| L4 | F07, F08, F12 | F05 |
| L5 | F10, F11, F09 | F08 |
| L6 | F15, F16, F17 | M1/M2/M8 + input catalogue model |
| L7 | F18, F19 | F16 + M5 |
| L8 | F20, F21, F22 | F19 + M5/M6/M7 + F03 catalogue |
| L9 | F24, F25, F26, F27, F23 | F19 + M6 |
| L10 | F13, F14 | F12 + reservation decision |

**Critical path:** `P → M1/M2/M5/M6/M8 → F01 → F02 → F04 → F05 → F16/F19 → F25 → F27`. Everything else is a branch off it. Delay on the posting engine delays all five flows.

### 4.3 Cycle analysis and the two intentional breaks

| Potential cycle | Why it appears | Break |
|---|---|---|
| F10 ↔ F08 | withdrawal needs available balance; ledger needs holds | available balance is computed **inside** the ledger service as `posted net − active holds`; no cross-feature call (implementation: one query joined on `party_id`) |
| F05 ↔ F12 | sale needs stock; stock comes from procurement | a phase boundary, not a code cycle: F12 starts only after F05 posts real stock |
| F21 ↔ F22 | issue document needs the issued purchase; issue needs document number | number is allocated at issue time inside the same transaction; the document only renders the snapshot |
| F25 ↔ F24 | ledger needs purchase value; history needs invoice reference | F25 reads F24 through a **query service interface**, not a table join across modules |

**No circular build dependency remains.** Any new edge must be added to this table with its break, or rejected.

---

## 5. End-to-end business workflows

Seven workflows cover the whole platform. Each is written as: trigger → steps (with the exact module that acts) → resulting records → consumers → exception paths → validations → permissions → open points.

**Reading convention:** `[PROPOSED]` marks behaviour the source document does not settle; it must be confirmed before coding that step (§15.1). Everything else is traceable to the Word document and the feature plan.

---

### W1 — Produce procurement: farmer → FPC → stock + farmer credit

**Starts in:** F01 (entry). **Ends in:** F05 (posting), then F08 (ledger visible), then F10 (money out).
**Actors:** FPC purchase operator (entry/submit), approver (approve/reject), accountant (settlement visibility).
**Screens:** Enter produce purchase → Review → PO Created → Approvals → Farmer transactions/ledger.

```mermaid
sequenceDiagram
  autonumber
  actor OP as FPC operator
  actor AP as Approver
  participant FE as Procurement UI
  participant API as PurchasesController
  participant SVC as ProcurementService
  participant POST as Posting service (M4/M5/M6)
  participant DB as PostgreSQL (RLS)
  OP->>FE: select farmer, commodity, qty, rate, payment method
  FE->>API: POST /purchases (draft)
  API->>SVC: CreateDraft
  SVC->>DB: purchase_vouchers + lines (Draft)
  OP->>FE: Review → Submit
  FE->>API: POST /purchases/{id}/submit (Idempotency-Key)
  API->>SVC: Submit
  SVC->>DB: allocate PUR-RCP number, status Submitted
  AP->>FE: Approvals queue
  FE->>API: POST /purchases/{id}/approve
  API->>POST: PostApproval (single transaction)
  POST->>DB: stock inward + farmer credit + status Approved
  POST->>DB: approval_history + audit
  Note over DB: stock, ledger and status commit together
```

| # | Actor | Feature | Action | API (proposed) | Records written | Status change |
|---|---|---|---|---|---|---|
| 1 | Operator | F01 | Choose farmer (eligible), commodity, godown, date, quantity + unit, rate, payment method | `GET /farmers`, `GET /catalog/commodities`, `GET /stores` | none | — |
| 2 | Operator | F01 | Add one or more lines; server previews amounts | `POST /purchases/preview` (optional) | none | — |
| 3 | Operator | F01 | Save draft | `POST /purchases` | `purchase_vouchers` + lines (`Draft`) | — → `Draft` |
| 4 | Operator | F02 | Submit | `POST /purchases/{id}/submit` | `fpc_document_sequences` (`PUR-RCP`), snapshot columns, `approval_history` (submitted) | `Draft` → `Submitted` |
| 5 | Approver | F04 | Approve | `POST /purchases/{id}/approve` | stock ledger + balances (inward produce), `party_ledger_entries` (credit farmer), `approval_history`, `audit_logs` | `Submitted` → `Approved` |
| 6 | Approver | F04 | Reject with reason | `POST /purchases/{id}/reject` | `approval_history`, `audit_logs` (no stock, no money) | `Submitted` → `Rejected` |
| 7 | Operator | F03 | Print/download receipt | `GET /purchases/{id}/document` | none (reads snapshot) | — |
| 8 | System | F05 | Settlement (wallet credit) | part of step 5 | ledger credit goes to **account balance**; wallet shows available = net − holds | — |
| 9 | Operator | F08 | View ledger | `GET /party-ledger/Farmer/{id}` | none | — |
| 10 | Operator | F10 | Withdraw | `POST /withdrawals` | `withdrawal_requests` + `farmer_wallet_holds` | `Pending` |
| 11 | Finance | F09 | Mark paid / reject | `POST /withdrawals/{id}/pay` · `/reject` | `withdrawal_requests`, ledger debit (`Payment`), hold released | `Pending` → `Paid` / `Rejected` |

**Data created and who consumes it**

| Record | Consumed by |
|---|---|
| `purchase_vouchers` (+ snapshot) | F03 document, F07 transactions, F08 ledger, F24 supplier history? **No** — supplier history is inputs only |
| `inventory_stock_ledger` inward produce | F12 availability, stock reports, F02 sale |
| `party_ledger_entries` credit | F08, F10 available balance, F07 KPIs |
| `fpc_document_sequences` | next purchase number |

**Exception paths**

| Event | Required behaviour |
|---|---|
| Edit a draft | allowed; recompute totals; number not yet allocated |
| Edit a submitted voucher | **forbidden** — withdraw to draft is not defined in the document; approver may reject and operator re-enters |
| Reject | reason mandatory (OQ-07 pending), no stock, no ledger; voucher stays visible with `Rejected` badge; re-submission creates a **new** voucher |
| Cancel a draft | `Cancelled` state, no number consumed if not submitted |
| Double submit / double approve | idempotency key returns the first result; second approve returns `409` with current status |
| Stock already posted then approval reversed | not supported by the document → no reversal UI; corrections require a Reversal movement (decision D-05) |
| Withdrawal exceeds available | `409` with `available`, `requested`; no partial hold |

**Validations (server is authoritative)**

1. Farmer exists, is `Approved` + active, belongs to the tenant (OQ-03).
2. Quantity > 0; unit in the allowed set for the commodity; conversion to base unit valid.
3. Rate > 0; line amount = qty × rate; totals and rounding per M1; amount-in-words matches net payable.
4. Payment method in the F01 subset (`FarmerWallet`, `Cash`, `BankTransfer`); bank transfer requires reference data (OQ-02).
5. At least one line; duplicate (commodity, unit) lines either merged or rejected — pick one and document it (plan §7).
6. Approver ≠ submitter if segregation of duties is approved (decision D-11).

**Permissions:** `procurement.purchase:create|submit|view`, `procurement.purchase:approve`, `finance.withdrawal:create|approve|pay`, `pii:reveal` for bank details.

**Open points:** godown mapping (D-01/09), GST source (D-10), auto-settle vs separate settlement (D-12), rejection reason mandatory (OQ-07), approver role (D-11).

---

### W2 — Buyer buy commodity: FPC → buyer (produce out)

**Starts in:** F12. **Ends in:** F14 document; delivery/payment explicitly out of scope.
**Actors:** FPC sales operator; no approver in the supplied screens.

```mermaid
sequenceDiagram
  autonumber
  actor OP as FPC sales operator
  participant FE as Sales UI
  participant API as SalesOrdersController
  participant STK as Stock service (M5)
  participant DB as PostgreSQL
  OP->>FE: select buyer, dispatch godown, products
  FE->>API: GET /inventory/availability?domain=Produce
  API->>STK: availability by store/commodity/grade
  STK-->>FE: on hand, reserved, available
  OP->>FE: quantities, selling rates, terms
  FE->>API: POST /sales-orders (draft)
  OP->>FE: Review → Submit
  FE->>API: POST /sales-orders/{id}/submit
  API->>DB: sales_orders + lines, SO number, optional reservation
  FE->>API: GET /sales-orders/{id}/document
```

| # | Actor | Feature | Action | API (proposed) | Records | Status |
|---|---|---|---|---|---|---|
| 1 | Operator | F12 | Pick buyer, godown, products with availability | `GET /business-partners?role=BUYER`, `GET /inventory/availability` | none | — |
| 2 | Operator | F12 | Enter quantity/rate; add lines (composer) | — | local form state | — |
| 3 | Operator | F12 | Save draft | `POST /sales-orders` | `sales_orders`, lines | `Draft` |
| 4 | Operator | F13 | Review: totals, GST, credit limit, payment terms | `GET /buyers/{id}/credit-status` | none | — |
| 5 | Operator | F13 | Submit | `POST /sales-orders/{id}/submit` | SO number, snapshot, reservation **[PROPOSED]** | `Submitted` → `PendingDelivery` |
| 6 | Operator | F14 | Print buyer order | `GET /sales-orders/{id}/document` | none | — |
| 7 | — | — | Dispatch (not in scope) | future | would consume reservation | — |

**Stock rule [PROPOSED — decision D-04]:** submit creates a `stock_reservations` row and does **not** move stock; dispatch (future) converts reservation into an `Outward` movement. Alternative approved model: submit deducts immediately. Only one may be implemented; the availability formula must then subtract reservations (or not) consistently everywhere.

**Credit rule [PROPOSED — decision D-06]:** compare order value against `Buyer.CreditLimit`; policy is `warn` or `block`. The document shows the limit but never states enforcement.

**Exception paths:** buyer inactive/blacklisted → block; credit exceeded → per policy; product unavailable → line disabled with reason; submit twice → `409`; cancel → reservation released, `Cancelled`.

**Permissions:** `sales.order:view|create|submit`.

**Consumers:** F14 only (no receivables module exists by design). Stock movements are visible to F03/F04 screens via availability.

---

### W3 — Order stock from supplier: FPC → supplier → input stock in

**Starts in:** F15 (catalogue/cart). **Ends in:** F19 (goods receipt → inward stock), feeding F24/F25.
**Actors:** store/purchase operator, receiving operator.

```mermaid
sequenceDiagram
  autonumber
  actor OP as Purchase operator
  actor RC as Receiving operator
  participant CAT as Catalogue UI (F15)
  participant PO as PurchaseOrdersController
  participant GR as GoodsReceiptsController
  participant STK as Stock service (M5)
  OP->>CAT: browse/search/filter input products
  CAT->>PO: GET /input-products (+ availability)
  OP->>CAT: add to cart (qty, unit)
  OP->>PO: POST /purchase-orders/checkout (supplier, store, schedule)
  PO->>PO: allocate PO number, snapshot prices/GST
  RC->>GR: POST /goods-receipts (challan, received qty, batch, expiry)
  GR->>STK: inward posting per line
  STK-->>GR: balances updated
  GR-->>RC: receipt + PUR-IN voucher
```

| # | Actor | Feature | Action | API | Records | Status |
|---|---|---|---|---|---|---|
| 1 | Operator | F15 | Browse catalogue (search, category, supplier) | `GET /input-products` | none | — |
| 2 | Operator | F15 | Add to cart with qty/unit; cart totals incl. GST | local state | none | — |
| 3 | Operator | F16 | Checkout: supplier, delivery store, expected date, notes | `GET /suppliers`, `GET /stores` | none | — |
| 4 | Operator | F16 | Confirm PO | `POST /purchase-orders` | `purchase_orders`, lines, PO number, snapshot | `PendingDelivery` |
| 5 | Operator | F17 | Print PO | `GET /purchase-orders/{id}/document` | none | — |
| 6 | Operator | F18 | Track orders (KPIs, filters, search) | `GET /purchase-orders` | none | — |
| 7 | Receiving | F19 | Receive goods: challan no., received qty per line, batch, expiry, damage | `GET /purchase-orders/{id}` | none yet | — |
| 8 | Receiving | F19 | Confirm receipt | `POST /goods-receipts` | `goods_receipts`, lines, `inventory_stock_ledger` (Input, Inward), balances, `PUR-IN` number | PO → `PartiallyReceived`/`Received` |
| 9 | System | F24/F25 | Purchase history and payable source | `GET /supplier-finance/...` | none | — |

**Partial receipt rule:** each receipt posts only the received quantity; PO status is **derived** (`Received` when all lines fully received, `PartiallyReceived` otherwise). Over-receipt is rejected unless a tolerance is configured (decision D-07).

**Exception paths:** cancel PO before any receipt → `Cancelled`, no stock; cancel after partial receipt → forbidden (close remaining qty instead); receipt with zero lines → `400`; duplicate challan for same PO line → warn/block per plan; stock posting failure → whole receipt rolls back.

**Batch/expiry:** required for products flagged `TracksBatch`/`TracksExpiry`; batch becomes part of the stock balance key.

**Permissions:** `catalog.input:view`, `procurement.po:create|view`, `procurement.receipt:create`.

**Consumers:** F20 (farmer catalogue availability), F24 (history), F25 (invoice/payable), F23 (KPIs).

---

### W4 — Farmer orders products: FPC → farmer (input stock out + wallet debit)

**Starts in:** F20. **Ends in:** F22 (issue + wallet posting).
**Actors:** FPC counter operator; farmer receives the receipt.

```mermaid
sequenceDiagram
  autonumber
  actor OP as FPC counter operator
  participant FE as Farmer purchase UI
  participant API as FarmerPurchasesController
  participant STK as Stock (M5)
  participant LED as Ledger (M6/M7)
  OP->>FE: select farmer, issuing store
  FE->>API: GET /input-products?storeId=… (availability)
  OP->>FE: cart quantities
  FE->>API: POST /farmer-purchases (draft)
  OP->>FE: choose payment mode (wallet/cash/UPI)
  FE->>API: POST /farmer-purchases/{id}/issue
  API->>STK: outward posting (Input)
  API->>LED: debit (wallet) or record cash/UPI receipt
  API->>API: issue number + snapshot
  FE->>API: GET /farmer-purchases/{id}/document
```

| # | Actor | Feature | Action | API | Records | Status |
|---|---|---|---|---|---|---|
| 1 | Operator | F20 | Select farmer (eligible) + issuing store | `GET /farmers`, `GET /stores?type=Retail` | none | — |
| 2 | Operator | F20 | Browse input catalogue with store availability | `GET /input-products?storeId=` | none | — |
| 3 | Operator | F20 | Cart quantities; totals incl. GST | local | none | — |
| 4 | Operator | F21 | Review: farmer balance, payment mode, notes | `GET /farmers/{id}/balance` | none | — |
| 5 | Operator | F21 | Issue **[PROPOSED: single atomic stage — decision D-03]** | `POST /farmer-purchases/{id}/issue` | `farmer_purchases`, lines, stock outward, ledger debit/hold, issue number, snapshot | `Issued` |
| 6 | Operator | F22 | Print issue receipt | `GET /farmer-purchases/{id}/document` | none | — |
| 7 | — | — | Cancel before issue | `POST /farmer-purchases/{id}/cancel` | none | `Cancelled` |

**Money rule:** `FarmerWallet` → ledger debit (reduces account balance) and, if the wallet is a distinct sub-balance, an explicit wallet debit entry **[PROPOSED — decision D-08 vocabulary]**. `Cash`/`Upi` → payment record on the purchase, no ledger debit (money already received) or a debit+credit pair; **one model must be chosen** so the ledger reconciles.

**Insufficient funds:** if wallet mode and available < total → block with `409` (no partial credit sales; farmer credit sales are out of scope per `02` A-22).

**Exception paths:** stock insufficient → line blocked, issue fails atomically; cancel after issue → not allowed (reversal only via a future returns module); duplicate issue → idempotency; document reprint → same number, same snapshot.

**Permissions:** `farmerpurchase.issue:create|view`, `finance.wallet:debit`.

**Consumers:** F22 (document), F07/F08 (farmer transactions and ledger show the debit), F21 next purchase (balance), F24? **No** — supplier history never includes farmer purchases.

---

### W5 — Supplier finance: purchase → invoice → payable → payment → statement

**Starts in:** F25 (invoice recorded against an F03 purchase) or F26 (payment). **Ends in:** F27 (statement).
**Actors:** accounts payable clerk, finance approver, bank operator.
**Reference arithmetic from the source screens (used as acceptance example):** invoices `45,000 + 82,068 + 28,750 + 746 = ₹1,56,564`; payments `₹1,37,814`; outstanding `₹18,750`; the open invoice `UAI/26-27/106` is due 28 Dec 2026. These numbers **must reconcile** on F25, F27 and F23 — currently three screens show different totals (risk R19).

```mermaid
sequenceDiagram  
  autonumber
  actor CL as AP clerk
  actor AP as Finance approver
  participant PO as Purchase orders (F03)
  participant INV as Supplier invoices (F25)
  participant LED as Party ledger (M6)
  participant PAY as Supplier payments (F26)
  participant ST as Statement (F27)
  CL->>PO: find received purchase (PO / PUR-IN)
  CL->>INV: record supplier invoice (UAI/… , date, taxable, GST, total)
  INV->>LED: credit supplier (payable)
  CL->>PAY: create payment (mode, amount, UTR, bank account)
  PAY->>LED: debit supplier
  AP->>PAY: approve/clear payment
  ST->>LED: read period entries
  ST->>PAY: read payments
  ST-->>CL: statement + outstanding invoice
```

| # | Actor | Feature | Action | API | Records | Status |
|---|---|---|---|---|---|---|
| 1 | Clerk | F24 | Locate purchase to invoice | `GET /supplier-finance/{supplierId}/purchases` | none | — |
| 2 | Clerk | F25 | Record invoice: supplier number, date, PO/receipt reference, taxable, GST, total, due date | `POST /supplier-invoices` | `supplier_invoices`, ledger credit | invoice `Unpaid` |
| 3 | Clerk | F26 | Register payment: mode (NEFT/RTGS/Cheque/UPI), amount, date, bank account, UTR | `POST /supplier-payments` | `supplier_payments` (`Pending`) | — |
| 4 | Approver | F26 | Approve/clear payment | `POST /supplier-payments/{id}/clear` | ledger debit, invoice allocation, `Cleared` | invoice `PartiallyPaid`/`Paid` |
| 5 | Clerk | F25 | View ledger with running payable | `GET /party-ledger/Supplier/{id}` | none | — |
| 6 | Clerk | F27 | Generate statement for period | `GET /supplier-statements?from&to` + `POST /supplier-statements` | `STMT-` number, snapshot | — |
| 7 | Clerk | F23 | Overview KPIs | `GET /supplier-finance/{id}/summary` | none | — |

**Ledger rules:** invoice = **credit** (payable increases); payment = **debit**; opening balance = `Opening` entry per financial year (decision D-09). Running balance is computed by M6 in posting order (`entry_date`, then `posted_at_utc`), never by the client.

**Allocation rule:** a payment may settle one or more invoices; allocation rows record `(payment_id, invoice_id, amount)`. Without allocation the statement cannot show which invoice remains open — the source screen does show an open invoice, so allocation is required.

**Exception paths:** invoice exceeding PO value → warn/block (decision); duplicate supplier invoice number per supplier → unique constraint violation surfaced as `409`; payment > outstanding → block unless advance payments are approved (then a debit balance is allowed); payment cancellation after clearing → reversal entries only, never deletion; statement for a period with no activity → empty statement, still valid.

**Permissions:** `finance.supplier_invoice:create|view`, `finance.supplier_payment:create|approve`, `finance.statement:view|generate`.

**Consumers:** F23 (summary), F27 (statement), future buyer receivables reuse the same ledger mechanics.

---

### W6 — Farmer funds: ledger balance → withdrawal → payment

**Starts in:** F08 (balance exists) / F10 (request). **Ends in:** F09 (paid).
**Actors:** farmer (requesting, at the FPC counter or portal), finance operator, approver.

```mermaid
stateDiagram-v2
  [*] --> Pending: request submitted (hold created)
  Pending --> Approved: approver approves
  Pending --> Rejected: approver rejects (hold released)
  Approved --> Paid: payment recorded (ledger debit)
  Approved --> Rejected: payment fails
  Paid --> [*]
  Rejected --> [*]
```

| # | Actor | Feature | Action | API | Records | Status |
|---|---|---|---|---|---|---|
| 1 | Farmer/operator | F10 | Select verified bank account, amount, note | `GET /member-bank-accounts?farmerId=` | none | — |
| 2 | Operator | F10 | Submit request | `POST /withdrawals` | `withdrawal_requests`, `farmer_wallet_holds` | `Pending` |
| 3 | Approver | F09 | Approve | `POST /withdrawals/{id}/approve` | hold confirmed | `Approved` |
| 4 | Finance | F09 | Record payment (UTR/reference) | `POST /withdrawals/{id}/pay` | ledger debit, hold released, `audit_logs` | `Paid` |
| 5 | Approver | F09 | Reject with reason | `POST /withdrawals/{id}/reject` | hold released | `Rejected` |

**Balance formula (single implementation, decision D-08):**
`availableToWithdraw = postedBalance (credits − debits) − activeHolds`.
The API returns `accountBalance`, `holdAmount`, `availableToWithdraw`, `outstanding` **together** with a caption, so screens cannot disagree (audit A-10, risk R15).

**Exception paths:** amount > available → `409` with the three figures; amount ≤ 0 → `400`; bank account not verified → disabled; concurrent requests → hold creation uses a row lock so two requests cannot both pass; payment recorded twice → idempotency; rejection after payment → not allowed.

**Permissions:** `finance.withdrawal:create|view|approve|pay`, `bank_account:view`.

---

### W7 — Period close and cross-feature reconciliation

**Starts in:** any feature's month-end review. **Purpose:** prove that stock, money and documents agree across features before statements are issued.

| # | Check | Query basis | Pass condition | Owner |
|---|---|---|---|---|
| 1 | Stock balance = sum of movements | `inventory_stock_balances` vs `SUM(inventory_stock_ledger)` per store/domain/item/unit | equal for every row | M5 |
| 2 | No negative on-hand | balances | `on_hand >= 0` | M5 |
| 3 | Produce inward = approved vouchers | stock ledger `reference_type='PurchaseVoucher'` vs approved vouchers | equal quantity per commodity/unit | F05 |
| 4 | Input inward = receipts | stock ledger `reference_type='GoodsReceipt'` vs `goods_receipt_lines` | equal | F19 |
| 5 | Input outward = issued farmer purchases | stock ledger vs `farmer_purchase_lines` | equal | F21 |
| 6 | Farmer ledger credit = approved voucher net | `party_ledger_entries` vs `purchase_vouchers.net_payable` | equal per voucher | F05 |
| 7 | Farmer ledger debit = issued purchases + paid withdrawals | ledger vs `farmer_purchases`/`withdrawal_requests` | equal | F21/F09 |
| 8 | Supplier ledger credit = invoices | ledger vs `supplier_invoices.total` | equal | F25 |
| 9 | Supplier ledger debit = cleared payments | ledger vs `supplier_payments` | equal | F26 |
| 10 | Payable = invoiced − paid | ledger closing vs F23 summary vs F27 statement | identical figure on all three screens | F23/F25/F27 |
| 11 | PO status matches receipts | `purchase_orders` vs receipts | derived correctly | F19 |
| 12 | Reservation ≤ on hand | `stock_reservations` vs balances | never over-reserved | F02 |
| 13 | Documents unique | sequences | no duplicate document numbers per FPC/type | M8 |
| 14 | Orphan check | every transactional row has a valid FPC and party | zero orphans | all |

**Implementation:** these become a `/api/v1/inventory/reconciliation` and `/api/v1/finance/reconciliation` **read-only** endpoint (or a Hangfire job writing a report). They must never mutate data; discrepancies are investigated, then corrected with explicit reversal entries that cite a reason and an approver.

**Tenant check:** run checks 1–14 for two FPCs in the same test database and assert zero cross-tenant rows in every response (RLS verification, §14).

---

## 6. Shared entity and data ownership

### 6.1 Ownership matrix

Legend: **O** = owner (single writer) · **C** = may create via owner's service · **R** = read-only · **—** = no access.

| Entity / table | Owner | Create | Read | Update | Referenced by (FK) | PK / natural key | Lifecycle | Uniqueness | Tenant |
|---|---|---|---|---|---|---|---|---|---|
| `business_partners` | existing BP feature | BP feature only | F02, F03, F05, F12–F14, F16, F23–F27 | BP feature | supplier, buyer, invoices, payments, orders | `Id` (Guid) / `PartnerCode` (`SUP-001`, `BUY-001`) | active/inactive; soft-delete | `(fpc_id, partner_code)` | RLS |
| `business_partner_roles` | existing BP | BP | same as above | BP | — | `(partner_id, role_type)` | additive | unique pair | RLS |
| `suppliers` | existing BP | BP | F03, F05, F16, F23–F27 | BP (+ verification cols by F05) | POs, invoices, payments | `Id` / `SupplierCode` | profile + 1:1 | 1:1 with partner | RLS |
| `buyers` | existing BP | BP | F02, F12–F14 | BP | sales orders | `Id` / `BuyerCode` | profile + 1:1 | 1:1 | RLS |
| `business_partner_bank_accounts` | existing BP (+ F05 verification fields) | BP / F05 verification | F05, F26 | BP for data, F05 for verification | payments | `Id` / hash of number | verified/unverified | one primary per partner | RLS, encrypted |
| `farmers`, `farmer_bank_accounts` | existing Farmers feature | Farmers | F01, F04, F06–F11, F20–F22 | Farmers | vouchers, ledger, withdrawals | `Id` / `MemberCode` | Approved/active gate | `(fpc_id, member_code)` | RLS |
| `stores` | existing Stores | Stores | all flows | Stores | vouchers, POs, receipts, issues | `Id` / `StoreCode` | active | `(fpc_id, store_code)` | RLS |
| `commodities` | existing Catalog | Catalog | F01, F02, F03, F12, F15, F20 | Catalog | voucher lines, stock | `Id` / code | master | `(kind, code)` | shared/master |
| `input_products` | **F03** | F03 | F04, F15, F16, F20, F24 | F03 | PO lines, receipt lines, stock, farmer purchase lines | `Id` / `ProductCode` | draft→active→archived | `(fpc_id, product_code)` | RLS |
| `input_product_batches` | **F03/F19** (created at receipt) | F19 | F20, F21, F24 | F03 | stock balances | `Id` / `(product_id, batch_no)` | expiry tracked | unique batch per product | RLS |
| `sales_product_skus` **[PROPOSED]** | **F02** | F02 | F12–F14 | F02 | sales lines | `Id` / `SkuCode` (`PRD-001`) | active | `(fpc_id, sku_code)` | RLS |
| `purchase_vouchers`, `purchase_voucher_lines` | **F01/F02** | F01 | F03, F04, F05, F07, F08 | F01 (draft only) | ledger, stock | `Id` / `Reference` (`PUR-RCP-…`) | Draft→Submitted→Approved/Rejected (+Cancelled) | `(fpc_id, reference)` | RLS |
| `purchase_orders`, `purchase_order_lines` | **F16** | F16 | F17, F18, F19, F24, F25 | F16 (pre-receipt only) | receipts, invoices | `Id` / `PONumber` | PendingDelivery→PartiallyReceived/Received/Cancelled | `(fpc_id, po_number)` | RLS |
| `goods_receipts`, `goods_receipt_lines` | **F19** | F19 | F24, F25 | none (immutable) | stock ledger | `Id` / `InwardNumber` (`PUR-IN-…`) | posted | `(fpc_id, inward_number)` | RLS |
| `inventory_stock_ledger` | **M5 service** | via F01/F02/F03/F04 | all read models | never (append-only) | — | `Id` / unique posting key | append-only | `(reference_type, reference_id, item_ref_id, movement_type)` | RLS |
| `inventory_stock_balances` | **M5 service** | M5 | F12, F15, F18, F20, F21, F23, F24 | M5 | — | `Id` / `(store, domain, item, unit, batch?)` | derived | unique balance key | RLS |
| `stock_reservations` **[PROPOSED]** | **F13** | F13 | F12, F21 (if two-stage) | F13 (release) | — | `Id` | Active→Released/Consumed | `(reference_type, reference_id, item_ref_id)` | RLS |
| `party_ledger_entries` | **M6 service** | via F05/F21/F26/F09 | F07, F08, F09, F10, F21, F25, F27 | never (append-only) | — | `Id` / posting key | append-only | `(reference_type, reference_id, entry_type, party_type, party_id)` | RLS |
| `farmer_wallet_holds` | **M7 service** | F10 | F09, F10, F21 | M7 | — | `Id` | Active→Released/Consumed | `(source_type, source_id)` | RLS |
| `withdrawal_requests` | **F10** | F10 | F09 | F09 (status) | holds, ledger | `Id` / `RequestNumber` | Pending→Approved→Paid / Rejected | `(fpc_id, request_number)` | RLS |
| `supplier_invoices` | **F25** | F25 | F23, F26, F27 | F25 (before payment) | payments allocation | `Id` / `(supplier_id, invoice_number)` | Unpaid→PartiallyPaid→Paid | supplier invoice number unique per supplier | RLS |
| `supplier_payments` | **F26** | F26 | F23, F25, F27 | F26 (clear) | allocation | `Id` / `PaymentNumber` (`PAY-…`) | Pending→Cleared/Cancelled | `(fpc_id, payment_number)`; UTR unique if present | RLS |
| `supplier_payment_allocations` | **F26** | F26 | F25, F27 | F26 | — | composite | — | `(payment_id, invoice_id)` | RLS |
| `sales_orders`, `sales_order_lines` | **F12/F13** | F12 | F14 | F12 (draft) | reservations | `Id` / `SONumber` | Draft→Submitted→PendingDelivery→…/Cancelled | `(fpc_id, so_number)` | RLS |
| `farmer_purchases`, `farmer_purchase_lines` | **F21** | F21 | F22, F07, F08 | F21 (pre-issue) | stock, ledger | `Id` / issue number | Draft→Issued/Cancelled | `(fpc_id, issue_number)` | RLS |
| `fpc_document_sequences` | **M8 service** | all document creators via M8 | — | M8 only | — | `(fpc_id, document_type)` | monotonic | PK pair | RLS |
| `approval_history`, `audit_logs` | existing | all via services | all | never | — | `Id` | append-only | — | RLS |

### 6.2 Business Partner architecture (the sharing mechanism — verified in code)

`Fpc.Domain/Entities/BusinessPartnerEntities.cs` already provides the correct model. **No new organisation table may be created for buyers, suppliers, or supplier finance.**

| Need | Existing model | Rule for the new features |
|---|---|---|
| One organisation used as both buyer and supplier | `BusinessPartner` + `BusinessPartnerRole` (`BUYER`/`SUPPLIER`) | add a role row, never a second partner |
| Buyer commercial terms | `Buyer.CreditLimit`, `Buyer.PaymentTermsDays`, `Buyer.BuyerType` | F12/F13 read; F13 may compute credit status, not store a copy |
| Supplier commercial terms | `Supplier.SupplierCategory`, `Supplier.PaymentTermsDays`, 1:1 `BusinessPartnerId` | F16 reads terms for the PO; F25 uses `PaymentTermsDays` for due dates |
| Bank accounts | `BusinessPartnerBankAccount` with AES-256-GCM ciphertext + blind-index hash + last4 | F26 adds **verification** columns (status, verified at/by, evidence doc id); it must not store a second account number |
| Documents | `BusinessPartnerDocument` (`DocumentType`, storage key, content type) | cancelled cheque / GST certificate reuse this table |
| Address / contacts / statutory | partner fields (`Gstin`, `Pan`, `Address`, `StateCode`, `DistrictCode`, `PinCode`), `MobileNumber`, `LandlineNumber` | document snapshots copy these values; no per-feature address table |

**Supplier vs buyer profile screens:** both render through `PartnerProfileLayout`, which currently hard-codes `'overview' | 'details' | 'transactions' | 'documents'` (`PartnerProfileLayout.tsx`). F23–F27 must pass a **`tabs` prop** with extra tabs (`purchase-history`, `ledger`, `bank-accounts`, `statement`) so the buyer screen is unchanged (`02` R23).

### 6.3 Other shared data — investigated, not assumed

| Area | Verified state | Blueprint ruling |
|---|---|---|
| Addresses | `Farmer` (village/district/state + LGD codes), `BusinessPartner` (address, state/district codes, pin), `Store.addressLine` | reuse; documents snapshot text values; no address master needed |
| Contact details | `Farmer.MobileNumber`, partner `MobileNumber` + `LandlineNumber`, `Email` | masked display via existing PII components; mobile validation defect A-23/B-10 remains open |
| Bank accounts | farmer (`FarmerBankAccount`) and partner (`BusinessPartnerBankAccount`), both encrypted + blind index | two tables by design (different KYC/ownership); F10/F26 read them, never duplicate |
| Statutory registrations | `Fpc` (CIN/PAN/GSTIN), partner (`Gstin`, `Pan`), shareholder KYC | reuse for documents |
| Documents | `FpcDocument`, `BusinessPartnerDocument`, `FarmerDocument` + `FileUpload`/`UploadQueueList` | reuse storage pattern; generated documents are **DTOs**, not stored files (unless archiving is approved) |
| Geographical master data | LGD tables + `LocationsController`; `LgdStateDistrictFields`, `VillageInfiniteSelect` | reuse; no new geography tables |
| Products / commodities | `Commodity` (`ItemKind` PRODUCE/INPUT_SUPPLY), no SKU/price; `StoreInventorySummary` is aggregates only | two product models by design: produce SKU/grade for F02 and `input_products` for F03/F04 (A-08) |
| Farmers / shareholders | full masters exist | reuse; F04/F20 need only identity + eligibility + balance |
| Orders and transactions | none exist | new tables per §6.1, one per document type |
| Workflow statuses | `ApprovalStatus` exists; no delivery/settlement vocabularies | one enum per dimension (§6.4) |

### 6.4 Status ownership and vocabulary

| Dimension | Enum | Owner | Values | Never used for |
|---|---|---|---|---|
| Approval | `ApprovalStatus` (existing) | F01 | `Draft`, `Submitted`, `Approved`, `Rejected`, `OnHold` | delivery, issue, payment |
| Supplier PO | `PurchaseOrderStatus` | F16/F19 | `PendingDelivery`, `PartiallyReceived`, `Received`, `Cancelled` | approval |
| Sales | `SalesOrderStatus` | F12/F13 | `Draft`, `Submitted`, `PendingDelivery`, `PartiallyDispatched`, `Dispatched`, `Cancelled` | approval |
| Farmer purchase | `FarmerPurchaseStatus` | F21 | `Draft`, `Issued`, `Cancelled` (+ `Placed` only if D-03 approves two stages) | "Pending Delivery" wording |
| Supplier invoice | `SupplierInvoiceStatus` | F25 | `Unpaid`, `PartiallyPaid`, `Paid` | order state |
| Payment | `PaymentStatus` | F26/F09 | `Pending`, `Cleared`/`Paid`, `Cancelled` | document state |
| Stock movement | `InventoryMovementType` | M5 | `Inward`, `Outward`, `Reversal` | business status |
| Ledger entry | `LedgerEntryType` | M6 | `Credit`, `Debit`, `Opening`, `Reversal` | display text |

**Derived, never stored twice:** PO receipt status (from receipts), invoice payment status (from allocations), stock on hand (from balances table maintained by postings), party balance (from ledger).

### 6.5 Snapshot vs reference (the rule that keeps history honest)

| Stored as reference (FK) | Stored as snapshot (value copy) |
|---|---|
| farmer id, supplier id, buyer id, store id, commodity/product id, batch id | names, codes as printed, addresses, GSTIN, mobile (masked), unit label, rate, GST %, line amounts, totals, amount-in-words, terms, due dates |
| voucher/PO/receipt ids on ledger rows | document numbers as printed, entry descriptions |

**Test:** editing a commodity name or a partner address must **not** change any previously issued document or ledger description. If it does, the snapshot is missing.

---

## 7. Reusable component integration strategy

### 7.1 Four layers, one direction of dependency

```
L1 primitives        Button · Input · Select · DatePicker · Table · Modal · Badge … (exists)
        ↑
L2 shared patterns   MoneyValue · EntitySelect · TotalsCard · LedgerTable · DocumentPreviewModal …
        ↑
L3 business sections ProductCard · CartPanel · PaymentMethodSelector · PartnerBankFields …
        ↑
L4 feature documents PurchaseDocument · SupplierPODocument · SalesOrderDocument ·
                     FarmerIssueDocument · SupplierStatement   (deliberately not shared)
```

**Dependency rule:** lower layers never import from higher layers; L2/L3 never import a feature module; a feature may compose any layer. This is what prevents the "one enormous configurable component".

### 7.2 Verified existing assets to reuse (do not rebuild)

| Asset | Location | Reuse in |
|---|---|---|
| `Button`, `Card`(+parts), `Badge`, `Alert`, `Checkbox`, `Radio`, `Switch`, `Textarea`, `Input`, `Select`, `MultiSelect`, `DatePicker`, `FormField`, `InfoTooltip`, `ProgressBar`, `RowActionsMenu`, `FileUpload`, `UploadQueueList`, `ValidationModeToggle`, `ImagePreview` | `src/shared/components/` | every flow |
| `Table<T>` — already supports `footer` | `src/shared/components/Table.tsx` | all listings, documents' line tables |
| `Modal`, `ConfirmationModal` | `src/shared/components/` | documents, destructive actions |
| `Pagination` + `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions` | `src/shared/components`, `src/shared/hooks` | lists, remote selects |
| `PageLoadingFallback`, `RouteErrorBoundary`, `GlobalLoadingOverlay`, `NotificationProvider` | `src/shared/` | all pages |
| `useFpcForm`, `useApiErrorHandler`, `apiErrors`, `FormServerError`, wizard hooks | `src/shared/forms/` | every transaction form |
| `PrintPortal`, `print-document.css`, `print.css`, `useFpcLetterhead` | `features/farmers/components/print/`, `src/styles/`, `features/fpc/hooks/` | F03, F14, F17, F22, F27 |
| `PartnerProfileLayout`, `PartnerIdentityFields`, `PartnerBankFields`, `MemberBankAccountsSection`, `RevealablePiiField` | `features/business-partners/`, `features/farmers/` | F23, F26, F10, F11 |
| `LgdStateDistrictFields`, `VillageInfiniteSelect` | `features/onboarding/`, `features/locations/` | partner/farmer addresses |
| `document`/`date` formatters, `financialYear`, `idempotentUpload` | `src/shared/utils/` | all flows |

### 7.3 New shared components — full integration contract (17 builds)

Each row answers the ten required attributes. "Validation owner" means where the **rule** lives (the component enforces, the feature decides).

| # | Component | Location | Features | Common behaviour | Feature-specific configuration | Validation owner | Data loading | API interaction | State | Reuse boundary |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `StatCard` / `StatCardGrid` | `shared/components/` | F07, F09, F10, F18, F21, F23, F24, F25, F27 | label, value, caption, icon, accent, optional trend | labels, formatting, tone | shared shape; feature owns meaning | none | none (props only) | none | presentational only; no fetching |
| 2 | `MoneyValue` | `shared/components/` | all money screens and documents | ₹ + Indian grouping, decimals, negative styling, muted zero | decimals, emphasis, inline vs block | `numeric(18,2)` display rule | none | none | none | display only; **never** used to compute |
| 3 | `CurrencyInput` | `shared/components/` | F10, F16 | mask, min/max, step, ₹ prefix | limits per screen | shared format; feature owns limits | none | none | RHF field | not a calculator |
| 4 | `AmountInWords` | `shared/components/` | F03, F14, F17, F22, F27 | renders a **server-provided** string | locale label | server | none | none | none | display only (prevents client/server mismatch) |
| 5 | `EntitySelect` | `shared/components/` | F01–F05 | searchable remote select + `FormField` + infinite options + debounce | query hook, mapper, eligibility filter, placeholder | required/shape shared; eligibility **feature** | via caller's RTK Query hook | caller passes the hook | RHF field | shell only; never hard-codes endpoints |
| 6 | `StatusBadge` | `shared/components/` | all transactional | maps status string → `Badge` variant via one table | the map per domain | value must exist in map | none | none | none | unknown status renders neutral + logs |
| 7 | `QuantityUnitField` | `shared/components/` | F01, F02, F03, F04 | qty + unit pair, unit-aware decimals, conversion hint | allowed units, base unit, fractional policy | shared numeric; feature owns unit set | none | none | RHF field | no conversion logic beyond M2 helpers |
| 8 | `QuantityStepper` | `shared/components/` | F15, F20 (cart) | −/+ with min/max, direct entry | step, max = availability | >0, ≤ max | none | none | local/cart | cart-only |
| 9 | `SegmentedChoice` | `shared/components/` | F01, F04, F13 | accessible single-select pill group | options, orientation | one selected | none | none | RHF field | generic |
| 10 | `PaymentMethodSelector` | `shared/components/` | F01, F04 | options + wallet hint + affordability text | subset (`wallet/cash/bank` vs `wallet/cash/upi`) | required; affordability **feature** | balance via caller hook | none | RHF field | must not decide settlement |
| 11 | `TotalsCard` | `shared/components/` | F01–F05 | label/value stack, emphasis row, optional GST rows | labels, which rows, footer note | subtotal + GST = total | none | none | none (values from server or form calc) | no tax-rate logic |
| 12 | `ReadOnlyLineTable` | `shared/components/` | F02–F05 | lines with product/qty/rate/amount + optional status | column set, status vocabulary | none | none | none | props | no editing |
| 13 | `DynamicRowTable` | `shared/components/` | F01, F19 | add/remove rows, keyboard flow, row errors, sticky header, footer totals | columns, row factory, per-row validation, min/max rows | structural shared; row rules **feature** | none | none | RHF `useFieldArray` | **mechanics only** — never business rules |
| 14 | `AddItemComposer` | `shared/components/` | F12 (origin), F15, F20 | product select + qty + Add | product source, availability check | qty > 0 | via caller | caller | callback to parent | shell only |
| 15 | `ProductCard` | `shared/components/` | F15, F20 | name, category chips, price, GST, availability, stepper, add | supplier visibility, price audience, stock source | qty ≤ availability | via caller | caller | local | price policy stays in feature |
| 16 | `CartPanel` | `shared/components/` | F15, F20 | lines, qty edit, remove, subtotal/GST/total, CTA | CTA label, currency, empty text | totals formula shared | none | none | parent/feature | no checkout logic |
| 17 | `LedgerTable` | `shared/components/` | F08, F25, F27 | date, reference, particulars, debit, credit, running balance, footer totals | direction labels, statement variant | debit/credit sign + balance continuity | none | none | props | direction stays in feature |
| 18 | `LedgerSummaryCards` | `shared/components/` | F08, F25, F27 | opening, credits, debits, closing | labels, period | closing = opening + C − D | none | none | props | — |
| 19 | `WalletDeltaCards` | `shared/components/` | F07, F22, F25 | opening/movement/closing cards | labels | opening − debit = closing | none | none | props | availability formula stays in service |
| 20 | `PeriodSelector` | `shared/components/` | F08, F24, F25, F27 | from/to + presets (month, FY, custom) | presets, default, max range | from ≤ to | none | none | URL/query state | no reporting policy |
| 21 | `FilterPills` | `shared/components/` | F04, F09, F18, F23, F24 | single-select status filter with counts | options + counts | — | none | none | URL/query state | — |
| 22 | `TabNav` | `shared/components/` | F01–F11, F15, F18, F23–F27 | accessible tab strip, badges, deep-link | items, default tab | — | none | none | route/query | pages remain separate |
| 23 | `StageStepper` | `shared/components/` | F01–F04, F12–F14, F20–F22 | numbered stages, active/completed/upcoming | stage labels | — | none | none | props | labels per flow |
| 24 | `DocumentPreviewModal` | `shared/components/` | F03, F14, F17, F22, F27 | modal shell, print/download/close, `PrintPortal` | title, actions, paper size | — | caller fetches `DocumentDto` | caller | open/close local | body is per-document (L4) |
| 25 | `DocumentLetterhead` | `shared/components/` | all documents | FPC name/address/CIN/GSTIN/PAN/contact | compact variant | — | `useFpcLetterhead` | none | hook | no per-flow branding |
| 26 | `PartnerProfileLayout` enhancement | `features/business-partners/components/` | F23–F27 | existing layout + injectable tabs | `tabs` prop; buyer composition unchanged | — | existing | existing | props | supplier tabs must not appear for buyers |
| 27 | `BankAccountSummary` / `BankVerificationCard` | `shared/components/security` + `features/business-partners` | F10, F11, F26 | masked number, bank, primary chip, verification state/date/by | verification actions | account display rules shared; who verifies **feature** | caller | caller | props | reveal uses existing PII mechanism |
| 28 | `EmptyState` / `ErrorState` / `InlineValidationBanner` | `shared/components/` | all | icon, title, description, action; retry | copy | — | none | none | props | `Table` already covers its own states |
| 29 | `CategorySplitChart` | `shared/components/` | F24 | CSS/SVG bars with amounts and % | categories | percentages sum to 100 | none | none | props | no chart dependency (none installed) |
| 30 | `ExportButton` | `shared/components/` | F23, F24, F27 | CSV export of the current filtered set | columns, filename | non-empty | caller | none | local busy | permission checked by feature |

*Items 1–17 are the build backlog from `03` §6; 18–30 consolidate the remaining registry entries. Items 1–17 must exist before their first consumer phase (§12).*

### 7.4 Validation ownership (the rule that prevents drift)

| Rule | Lives in | Enforced by |
|---|---|---|
| Field shape (length, pattern, required) | shared Zod builders in `src/shared/validation/` (new) or the feature schema | RHF resolver + server |
| Cross-field arithmetic (qty × rate, GST, totals) | feature schema **and** server calculator | both; server wins |
| Domain eligibility (farmer approvable, buyer active, store warehouse) | feature policy object / server predicate | server; UI disables + explains |
| Availability / balance / credit | server service | server returns the number; UI never recomputes |
| Document immutability | server | `409` on edit attempts |

**Rules:**
1. A component never decides business validity. It renders errors from the schema it is given.
2. A schema never duplicates a server rule that depends on live data (balance, stock, credit).
3. `demoValidationSlice` may suppress *blocking* in demo mode — it must never remove a rule or alter a schema (`ValidationModeProvider` contract).
4. Error messages must be field-addressable so `apiErrors` can map `ProblemDetails.errors` back to the field.

### 7.5 State ownership

| State | Where | Never in |
|---|---|---|
| Session, role, tenant | `authSlice` (existing) | component state |
| UI chrome (sidebar, modals) | `uiSlice` (existing) | server cache |
| Offline queue | `syncSlice` + `shared/offline` | feature modules |
| Demo validation toggle | `demoValidationSlice` | forms |
| Server data (lists, balances, stock) | RTK Query cache | Redux slice, localStorage |
| Form values | React Hook Form | Redux |
| Cart (F15/F20) | feature hook/context | global store |
| Filters, tabs, period | URL search params (`useSearchParams`) | global store |

### 7.6 Anti-patterns (rejected — do not "improve" into these)

| Rejected | Why |
|---|---|
| Universal `<TransactionForm direction="in|out">` | four directions, four policies; hides business rules in a component |
| One `ProductSelector` for produce and inputs | different masters, units, pricing |
| Per-feature copies of `MoneyValue`/`TotalsCard`/`StatusBadge` | already duplicated ad hoc in 8+ places |
| Reusing the supplier PO document for a farmer sale | wrong legal document |
| A Redux slice per flow | all state is server or form state |
| Making `PartnerProfileLayout` supplier-only | buyers use it today |
| Adding a charting library for one chart | none installed; CSS/SVG suffices |

---

## 8. Frontend architecture and integration contracts

### 8.1 Module blueprint (create exactly this shape)

```
src/features/procurement/
├─ api/            procurementApi.ts (injectEndpoints) · types.ts
├─ components/     PurchaseLineEditor.tsx · PurchaseReviewCard.tsx · ApprovalRow.tsx
├─ documents/      PurchaseReceiptDocument.tsx
├─ hooks/          usePurchaseDraft.ts · useApprovalQueue.ts
├─ schemas/        purchase.schema.ts (Zod)
└─ index.ts        public barrel (only what other modules may import)

src/roles/fpc-admin/features/procurement/pages/
├─ PurchaseEntryPage.tsx
├─ PurchaseReviewPage.tsx
└─ PurchaseApprovalQueuePage.tsx
```

Naming rules: one endpoint module per domain, one schema per form, page files end in `Page.tsx`, document bodies live under `documents/`, and **nothing outside the feature imports its internal components** — only `index.ts`.

### 8.2 RTK Query contract

```ts
// src/shared/api/endpoints/procurement.endpoints.ts
export const PROCUREMENT_ENDPOINTS = {
  LIST: '/purchases',
  BY_ID: (id: string) => `/purchases/${encodeSegment(id)}`,
  SUBMIT: (id: string) => `/purchases/${encodeSegment(id)}/submit`,
  APPROVE: (id: string) => `/purchases/${encodeSegment(id)}/approve`,
  REJECT: (id: string) => `/purchases/${encodeSegment(id)}/reject`,
  DOCUMENT: (id: string) => `/purchases/${encodeSegment(id)}/document`,
} as const;
```

```ts
export const procurementApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getPurchases: b.query<PagedResult<PurchaseListItem>, PurchaseFilter>({
      query: (f) => ({ url: PROCUREMENT_ENDPOINTS.LIST, params: f }),
      providesTags: (r) => [
        { type: 'Voucher', id: 'LIST' },
        ...(r?.items ?? []).map((i) => ({ type: 'Voucher' as const, id: i.id })),
      ],
    }),
    submitPurchase: b.mutation<PurchaseDto, { id: string; idempotencyKey: string }>({
      query: ({ id }) => ({ url: PROCUREMENT_ENDPOINTS.SUBMIT(id), method: 'POST' }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: 'Voucher', id }, { type: 'Voucher', id: 'LIST' }, 'Stock', 'Ledger',
      ],
    }),
  }),
});
```

**Tag additions required in `src/app/api/tagTypes.ts`** (`Voucher` and `Stock` already exist):

| New tag | Used by | Notes |
|---|---|---|
| `PurchaseOrder` | F16–F19, F24 | list + per-id |
| `GoodsReceipt` | F19, F24 | |
| `SalesOrder` | F12–F14 | |
| `FarmerPurchase` | F20–F22 | |
| `InputProduct` | F03, F15, F16, F20 | catalogue edits |
| `Ledger` | F08, F21, F25, F27 | invalidated by any posting |
| `Wallet` | F07, F09, F10, F21, F22 | holds + balance |
| `Withdrawal` | F09, F10 | |
| `SupplierInvoice` | F25, F27 | |
| `SupplierPayment` | F26, F27 | |
| `SupplierStatement` | F27 | |
| `Document` | all document downloads | invalidate on snapshot change only |

**Rules:** one `baseApi`; per-domain files with `injectEndpoints`; `providesTags` always include a `LIST` sentinel and per-id entries; mutations invalidate their own entity **and every downstream tag they actually affect** (§8.3). No manual `refetch()` calls as a substitute for tags.

### 8.3 Cross-feature cache invalidation map

| Mutation (feature) | Must invalidate | Why |
|---|---|---|
| Create/update draft (F01/F12/F16/F21) | own entity list + id | simple refresh |
| Submit voucher (F02) | `Voucher`, `Document` | approval queue reads `Voucher` |
| Approve/reject (F04) | `Voucher`, `Stock`, `Ledger`, `Wallet` | posting changes stock, farmer balance, history |
| Goods receipt (F19) | `PurchaseOrder`, `GoodsReceipt`, `Stock`, `InputProduct` (availability) | F15/F20 availability must drop/rise |
| Farmer issue (F21) | `FarmerPurchase`, `Stock`, `Ledger`, `Wallet`, `InputProduct` | balance and stock both move |
| Supplier invoice (F25) | `SupplierInvoice`, `Ledger`, `SupplierStatement` | payable changes |
| Supplier payment (F26) | `SupplierPayment`, `SupplierInvoice`, `Ledger`, `SupplierStatement` | allocation changes invoice status |
| Withdrawal request/approve/pay (F10/F09) | `Withdrawal`, `Wallet`, `Ledger` | holds and debits |
| Sales submit (F13) | `SalesOrder`, `Stock` (availability) | reservation affects availability |
| Partner/bank verification (F26) | `BusinessPartner`, `Supplier` | profile tabs |

**Cross-feature visibility test (manual, per phase):** approve a voucher in one browser tab → the farmer ledger and transaction screens in another tab must show the posting after invalidation/refocus without a hard reload.

### 8.4 Endpoint catalogue (proposed unless marked existing)

All paths are under `/api/v1`. Conventions: list endpoints take `pageNumber`, `pageSize`, `sortBy`, `sortDescending` + filters and return `PagedResult<T>`; all return `ApiResponse<T>`; errors are `ProblemDetails`.

**Procurement (F01–F05)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| GET | `/purchases` | list/filter vouchers | `status, farmerId, from, to, search, page…` | `PagedResult<PurchaseListItemDto>` | `procurement.purchase:view` |
| GET | `/purchases/{id}` | voucher detail | — | `PurchaseDto` | same |
| POST | `/purchases` | create draft | `CreatePurchaseRequest` | `PurchaseDto` | `…:create` |
| PUT | `/purchases/{id}` | edit draft | `UpdatePurchaseRequest` | `PurchaseDto` | `…:create` |
| POST | `/purchases/{id}/submit` | submit (idempotent) | header `Idempotency-Key` | `PurchaseDto` | `…:submit` |
| POST | `/purchases/{id}/approve` | approve + post | header key | `PurchaseDto` | `…:approve` |
| POST | `/purchases/{id}/reject` | reject + reason | `{ reason }` | `PurchaseDto` | `…:approve` |
| GET | `/purchases/{id}/document` | document snapshot | — | `PurchaseDocumentDto` | `…:view` |
| GET | `/purchases/approvals` | queue with counts | filters | `PagedResult<ApprovalItemDto>` | `…:approve` |

**Farmer finance (F07–F11)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| GET | `/farmers/{id}/finance/summary` | KPIs + balances | — | `FarmerFinanceSummaryDto` | `finance.farmer:view` |
| GET | `/farmers/{id}/transactions` | purchase history | filters | `PagedResult<FarmerTransactionDto>` | same |
| GET | `/party-ledger/Farmer/{id}` | ledger + running balance | `from, to, page…` | `PagedResult<LedgerEntryDto>` + opening/closing | same |
| GET | `/farmers/{id}/balance` | `accountBalance`, `holds`, `available`, `outstanding` | — | `BalanceDto` | same |
| GET | `/withdrawals` | history | `farmerId, status, page…` | `PagedResult<WithdrawalDto>` | `finance.withdrawal:view` |
| POST | `/withdrawals` | request | `CreateWithdrawalRequest` | `WithdrawalDto` | `…:create` |
| POST | `/withdrawals/{id}/approve` | approve | — | `WithdrawalDto` | `…:approve` |
| POST | `/withdrawals/{id}/reject` | reject | `{ reason }` | `WithdrawalDto` | `…:approve` |
| POST | `/withdrawals/{id}/pay` | record payment | `{ reference, paidOn }` | `WithdrawalDto` | `…:pay` |
| GET | `/member-bank-accounts?farmerId=` | verified accounts | — | existing DTO | existing |

**Sales (F12–F14)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| GET | `/sales-products` | produce SKU/price list | filters | `PagedResult<SalesProductDto>` | `sales.order:view` |
| GET | `/inventory/availability` | available stock | `storeId, domain, itemId?` | `AvailabilityDto[]` | `inventory:view` |
| POST | `/sales-orders` | create draft | `CreateSalesOrderRequest` | `SalesOrderDto` | `sales.order:create` |
| PUT | `/sales-orders/{id}` | edit draft | same | `SalesOrderDto` | same |
| POST | `/sales-orders/{id}/submit` | submit + reserve | header key | `SalesOrderDto` | `sales.order:submit` |
| GET | `/sales-orders/{id}/document` | document | — | `SalesOrderDocumentDto` | `sales.order:view` |
| GET | `/buyers/{id}/credit-status` | limit/used/available | — | `CreditStatusDto` | `buyer:view` |

**Input catalogue + supplier procurement (F15–F19)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| GET | `/input-products` | catalogue | `search, category, supplierId, storeId, page…` | `PagedResult<InputProductDto>` | `catalog.input:view` |
| GET | `/input-products/{id}` | detail + batches | — | `InputProductDetailDto` | same |
| POST/PUT | `/input-products/{id}` | maintain product | `InputProductRequest` | `InputProductDto` | `catalog.input:manage` |
| GET | `/purchase-orders` | tracking list + KPIs | `status, supplierId, from, to, page…` | `PagedResult<PurchaseOrderListItemDto>` + summary | `procurement.po:view` |
| GET | `/purchase-orders/{id}` | detail + receipt progress | — | `PurchaseOrderDto` | same |
| POST | `/purchase-orders` | checkout | `CreatePurchaseOrderRequest` | `PurchaseOrderDto` | `procurement.po:create` |
| POST | `/purchase-orders/{id}/cancel` | cancel | `{ reason }` | `PurchaseOrderDto` | `procurement.po:create` |
| GET | `/purchase-orders/{id}/document` | PO document | — | `PurchaseOrderDocumentDto` | `procurement.po:view` |
| POST | `/goods-receipts` | post receipt | `CreateGoodsReceiptRequest` | `GoodsReceiptDto` | `procurement.receipt:create` |
| GET | `/goods-receipts` | receipts | `purchaseOrderId, page…` | `PagedResult<GoodsReceiptDto>` | `procurement.receipt:view` |

**Farmer purchases (F20–F22)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| POST | `/farmer-purchases` | create draft | `CreateFarmerPurchaseRequest` | `FarmerPurchaseDto` | `farmerpurchase:create` |
| PUT | `/farmer-purchases/{id}` | edit draft | same | `FarmerPurchaseDto` | same |
| POST | `/farmer-purchases/{id}/issue` | atomic issue | header key + `{ paymentMethod, reference? }` | `FarmerPurchaseDto` | `farmerpurchase:issue` |
| POST | `/farmer-purchases/{id}/cancel` | cancel draft | — | `FarmerPurchaseDto` | `farmerpurchase:create` |
| GET | `/farmer-purchases/{id}` | detail | — | `FarmerPurchaseDto` | `farmerpurchase:view` |
| GET | `/farmer-purchases/{id}/document` | issue receipt | — | `FarmerPurchaseDocumentDto` | same |

**Supplier finance (F23–F27)**

| Method | Path | Purpose | Request | Response | Permission |
|---|---|---|---|---|---|
| GET | `/supplier-finance/{supplierId}/summary` | overview KPIs | `period` | `SupplierSummaryDto` | `finance.supplier:view` |
| GET | `/supplier-finance/{supplierId}/purchases` | purchase history + items | `from, to, categoryId, page…` | `PagedResult<SupplierPurchaseDto>` | same |
| GET | `/supplier-invoices` | invoices | `supplierId, status, page…` | `PagedResult<SupplierInvoiceDto>` | `finance.supplier_invoice:view` |
| POST | `/supplier-invoices` | record invoice | `CreateSupplierInvoiceRequest` | `SupplierInvoiceDto` | `…:create` |
| GET | `/party-ledger/Supplier/{id}` | ledger | `from, to, page…` | ledger page + opening/closing | `finance.supplier:view` |
| POST | `/supplier-payments` | register payment | `CreateSupplierPaymentRequest` | `SupplierPaymentDto` | `finance.supplier_payment:create` |
| POST | `/supplier-payments/{id}/clear` | clear/allocation | `{ allocations[] }` | `SupplierPaymentDto` | `…:approve` |
| GET | `/supplier-statements/{supplierId}` | statement | `from, to` | `SupplierStatementDto` | `finance.statement:view` |
| POST | `/supplier-statements` | issue statement number | `{ supplierId, from, to }` | `SupplierStatementDto` | `finance.statement:generate` |
| PUT | `/business-partners/{partnerId}/bank-accounts/{accountId}/verify` | verify beneficiary | `{ status, evidenceDocumentId }` | existing DTO | `partner:update` |

**Existing endpoints to reuse unchanged:** `/farmers`, `/business-partners`, `/buyers`, `/suppliers`, `/stores`, `/catalog/commodities`, `/member-bank-accounts`, `/documents`, `/locations`, `/fpcs`.

### 8.5 Error, loading and empty-state contract

| Case | Backend | Frontend |
|---|---|---|
| Validation | `400` + `ProblemDetails.errors` keyed by PascalCase field | `useApiErrorHandler` maps to RHF `setError` via `apiErrors.ts`; unknown keys go to `FormServerError` |
| Not found / other tenant | `404` (never `403` for cross-tenant) | `ErrorState` with retry + back |
| Permission | `403` | hide/disable action; direct URL → `ErrorState` "not permitted" |
| Conflict (status, stock, balance, duplicate) | `409` + machine-readable `code` + context | inline `Alert` with the numbers (requested vs available) |
| Idempotent replay | `200` + original body | treated as success; no duplicate toast |
| Server error | `500` + trace id | generic message + trace id, retry |
| Loading | — | `PageLoadingFallback` (route), skeleton/`Table isLoading`, button busy state; never blank screens |
| Empty | — | `Table emptyState` / `EmptyState` with the reason (no stock, no invoices, no period activity) |

**Rule:** a `409` must never be shown as a generic "something went wrong" — the user needs the conflicting numbers to act.

### 8.6 Routing and navigation

| Concern | Rule |
|---|---|
| Route registration | `src/roles/fpc-admin/routing/index.tsx`, lazy via `lazyWithRetry`, wrapped in `RoleGuard` for `FpcAdmin` |
| Path shape | `/fpc/<module>/<resource>/<action>` — e.g. `/fpc/procurement/purchases/:voucherId/review` |
| Detail ids | path params (`:voucherId`, `:orderId`, `:purchaseId`, `:supplierId`) |
| Filters/period/tab | query string, so screens are shareable and back/forward works |
| Navigation entries | add to `navigation.config.ts` → `FpcAdmin.groups`; one new group (`Procurement`, `Sales`) or items under `Business Operations` — decide once, then follow |
| Cross-feature links | farmer ledger ↔ farmer transactions ↔ farmer profile; supplier profile tabs; never navigate into another module's internal page without an id |
| Deep link safety | every detail page handles missing/invalid id → `ErrorState`, never a crash |
| Existing screens | route paths of farmers/stores/buyers/suppliers must not change |

### 8.7 Identity, tenant and PII in the UI

1. Never send `fpcId` in a body; the backend resolves tenant from the session/membership. `OrganizationSwitcher` changes active FPC; after switching, invalidate all tags (`baseApi.util.invalidateTags`) — otherwise stale cross-tenant data is displayed.
2. Masked values (mobile, account number) come **masked from the server**; reveal calls the existing PII endpoint and is audited.
3. Never store tokens, balances or PII in `localStorage`.
4. `TsfAdmin` sees read-only states: hide mutation buttons based on `activeRole`, and rely on the server's `403` as the real gate.

### 8.8 Frontend prohibitions

- No new HTTP client, form library, state library, chart library, date library, or UI kit.
- No `redux-persist` (not installed; not needed).
- No business calculation in components (`Total = items.reduce(...)` is allowed only for a **preview** that the server replaces; the value that is saved/printed comes from the server).
- No duplicated `ApiResponse<T>` interfaces in new files — add one shared `src/shared/types/api.types.ts` export and use it (existing triplication is a recorded defect, do not extend it).
- No `any`; no silent `catch`; no `console.log` in committed feature code.

---

## 9. Backend architecture and integration contracts

### 9.1 Module layout for a new feature

```
Fpc.Domain/Entities/ProcurementEntities.cs        purchase_vouchers, lines (Fluent config elsewhere)
Fpc.Domain/Enums/ProcurementEnums.cs              PaymentMethod, PurchaseVoucherStatus? (use ApprovalStatus)
Fpc.Application/Features/Procurement/IProcurementService.cs
Fpc.Application/Features/Procurement/Dtos/PurchaseDtos.cs
Fpc.Infrastructure/Features/Procurement/ProcurementService.cs
Fpc.Infrastructure/Features/Procurement/ProcurementService.Queries.cs
Fpc.Infrastructure/Features/Procurement/ProcurementService.Workflows.cs
Fpc.Infrastructure/Persistence/Configurations/ProcurementConfigurations.cs
Fpc.Api/Controllers/V1/PurchasesController.cs
Fpc.Infrastructure/Migrations/<timestamp>_AddProcurementTables.cs   (+ RLS in the same migration)
```

Rules: one aggregate file per domain area; DTOs never reuse entities; service interface in Application (no EF types leak); controller has no `DbContext`; migration includes table + indexes + RLS + backfill for tenant (none needed for new tables).

### 9.2 Cross-feature service contracts (the only way to touch shared data)

These interfaces live in `Fpc.Application/Features/Platform/` and are implemented in `Fpc.Infrastructure/Features/Platform/`. **No feature may write the underlying tables.**

```csharp
public interface IDocumentNumberService
{
    /// Allocates the next number inside the caller's transaction.
    Task<string> NextAsync(DocumentType type, CancellationToken ct);
}

public interface IStockPostingService
{
    /// Posts one movement per line and maintains balances. Idempotent by (referenceType, referenceId, itemRefId, movementType).
    Task PostAsync(StockPostingRequest request, CancellationToken ct);

    /// Reverses a previous posting by writing Reversal movements; never updates history.
    Task ReverseAsync(string referenceType, Guid referenceId, string reason, CancellationToken ct);
}

public interface IStockAvailabilityReader
{
    Task<IReadOnlyList<StockAvailability>> GetAvailabilityAsync(
        Guid storeId, StockDomain domain, IReadOnlyCollection<Guid>? itemRefIds, CancellationToken ct);
}

public interface IPartyLedgerService
{
    /// Appends credit/debit entries with a running balance computed in posting order.
    Task PostAsync(PartyLedgerPosting posting, CancellationToken ct);

    Task<PartyBalance> GetBalanceAsync(PartyType partyType, Guid partyId, CancellationToken ct);

    /// Groups ledger rows for the reversal of a document; writes Reversal entries.
    Task ReverseAsync(PartyType partyType, Guid partyId, string referenceType, Guid referenceId,
                      string reason, CancellationToken ct);
}

public interface IWalletHoldService
{
    Task<Guid> CreateHoldAsync(WalletHoldRequest request, CancellationToken ct);
    Task ReleaseHoldAsync(Guid holdId, string reason, CancellationToken ct);
}

public interface IMoneyCalculator
{
    LineAmounts CalculateLine(decimal quantity, decimal rate, decimal gstPercent, RoundingPolicy policy);
    DocumentTotals CalculateTotals(IEnumerable<LineAmounts> lines, RoundingPolicy policy);
    string ToWords(decimal amount, string currency);
}

public interface IUnitConverter
{
    decimal ToBaseUnit(decimal quantity, string unitCode);
    bool IsAllowed(string unitCode, StockDomain domain);
}

public interface IDocumentSnapshotService
{
    Task<TDocument> BuildAsync<TDocument>(DocumentType type, Guid referenceId, CancellationToken ct)
        where TDocument : class;
}
```

**Contract rules**

| Rule | Rationale |
|---|---|
| Every method takes `CancellationToken` | pipeline consistency |
| Posting methods are called **inside** the caller's `IDbContextTransaction` | atomic stock + money + status (I-12) |
| Posting methods are idempotent by their posted reference | retries never double-post (I-08) |
| Readers return computed totals, never raw movement lists | clients cannot drift (I-07) |
| No feature calls another feature's *repository*; only Application interfaces | boundary enforcement |
| Interfaces are registered scoped in `ServiceCollectionExtensions` | one lifetime model |

### 9.3 Controller conventions

```csharp
[Route("api/v1/purchases")]
[Authorize(Policy = PolicyNames.AuthenticatedOnly)]
public sealed class PurchasesController : BaseApiController
{
    [HttpPost("{id:guid}/approve")]
    [RequirePermission(Permissions.Procurement.Approve)]
    [Idempotent]                         // existing idempotency infrastructure
    public async Task<ActionResult<ApiResponse<PurchaseDto>>> Approve(Guid id, CancellationToken ct)
        => Success(await _service.ApproveAsync(id, ct));
}
```

| Convention | Rule |
|---|---|
| Route base | `/api/v1/<plural-resource>` (existing controllers follow this) |
| Return | `ApiResponse<T>` via `Success`/`Failure`; `PagedResult<T>` for lists |
| Auth | `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(...)]` per action |
| Tenant | resolved from `ITenantContext`; `[AllowCrossTenant]` only on TsfAdmin reads |
| Validation | Fluent validation / data annotations → `400` `ProblemDetails`; business conflicts → `409` with `code` |
| Idempotency | `[Idempotent]` on all money/stock mutations; client sends `Idempotency-Key` |
| Sorting | whitelist `sortBy` values; unknown → `400` (prevents SQL injection/paging bugs) |
| Paging | clamp `pageSize` to a maximum (e.g. 100) |
| Errors | never leak stack traces; include `traceId` |

**Standard `409` codes** used across features: `already_submitted`, `already_approved`, `invalid_status`, `insufficient_stock`, `insufficient_balance`, `credit_limit_exceeded`, `duplicate_invoice_number`, `over_receipt`, `payment_exceeds_outstanding`, `hold_exists`.

### 9.4 DTO conventions

| Aspect | Rule |
|---|---|
| Naming | `XDto` for reads, `CreateXRequest` / `UpdateXRequest` for writes, `XListItemDto` for lists |
| Money | `decimal` (never `double`/`float`), 2 decimals |
| Quantity | `decimal`, 3 decimals + `unit` string |
| Dates | `DateOnly` for business dates, `DateTime` UTC (`…Utc`) for timestamps |
| Enums | serialized as strings; unknown values rejected |
| Snapshot fields | included in document DTOs so print never re-queries masters |
| Nullability | reference types nullable-by-default; required fields non-nullable |
| PII | masked by default; reveal requires explicit endpoint + permission |

### 9.5 Cross-module reads (queries, not joins)

| Consumer | Producer data | Allowed mechanism |
|---|---|---|
| F24 | purchase orders, receipts | `IPurchaseHistoryReader` (new Application interface implemented by the procurement module) |
| F25 | purchase value per PO/receipt | `IPurchaseValuationReader` |
| F27 | payments for period | `ISupplierPaymentReader` |
| F12/F15/F20 | stock availability | `IStockAvailabilityReader` |
| F23 | supplier aggregates | its own query service over ledger + invoices |

**Prohibited:** a `DbContext` query in `SupplierFinanceService` that `JOIN`s `purchase_orders`. Cross-module data must arrive through an interface so the owner can change its schema safely.

### 9.6 EF Core and migration rules

1. One configuration class per aggregate; `IEntityTypeConfiguration<T>` in `Persistence/Configurations/`.
2. `HasPrecision(18,2|3|4)` explicitly; `HasMaxLength` on every string; `IsRequired()` matching DTO validation.
3. Unique indexes named `ix_<table>_<cols>`; partial indexes for soft-deleted rows where applicable.
4. FK delete behaviour: `Restrict` for transactional references (never cascade-delete a document that has ledger rows).
5. `fpc_id` + `IMustHaveTenant` + RLS policy `fpc_tenant_isolation_policy` in the **same** migration; verify with `SELECT` under two tenants.
6. Append-only tables (`inventory_stock_ledger`, `party_ledger_entries`) get no `UPDATE` path in code; consider a DB trigger/permission to reject updates (optional, decision).
7. Migrations are additive; never edit a shipped migration; never drop a column with data without a planned backfill.
8. Every migration has a rollback (`Down`) that is actually tested on an empty database.

### 9.7 Permissions: declare once, seed three times

`Permissions.cs` constants are necessary but **not sufficient**. A new permission must be added to:

| Site | File | Effect if missed |
|---|---|---|
| 1. Constants | `Fpc.Application/Common/Security/Permissions.cs` | compile-time reference fails |
| 2. Canonical roles | `DbInitializer.GetCanonicalSystemRoles()` | role never receives the permission → `403` for everyone |
| 3. Access resolution | `AuthHelpers.ResolveActiveAccess()` | permission missing from the session payload → UI hides the action |
| 4. Workflow fallback | `AuthService.Workflows.cs` (TsfAdmin fallback list) | cross-tenant admin flows break |

| Module | Proposed constants | FpcAdmin | TsfAdmin | Accountant (if enabled) |
|---|---|---|---|---|
| Procurement | `procurement.purchase:view|create|submit|approve` | all | view | view + approve? |
| Inventory | `inventory:view` | yes | view | view |
| Catalogue | `catalog.input:view|manage` | all | view | view |
| Supplier PO | `procurement.po:view|create` | all | view | view |
| Receipts | `procurement.receipt:view|create` | all | view | view |
| Sales | `sales.order:view|create|submit` | all | view | view |
| Farmer purchase | `farmerpurchase:view|create|issue` | all | view | view |
| Farmer finance | `finance.farmer:view`, `finance.withdrawal:view|create|approve|pay` | all | view | view + approve/pay? |
| Supplier finance | `finance.supplier:view`, `finance.supplier_invoice:view|create`, `finance.supplier_payment:view|create|approve`, `finance.statement:view|generate` | all | view | view + create? |
| PII | `pii:reveal` (existing) | yes | — | — |

**Role gap (blocking for the approval screen):** `Permissions.IsAllowedRole` accepts only `FpcAdmin` and `TsfAdmin`; `Accountant` is seeded with zero permissions. The approval screen's "Admin / Accountant" subtitle cannot be honoured until decision **D-11** enables the role and its permissions. Until then, approvals are `FpcAdmin` only — do not fake the label.

### 9.8 Transactions, locking and concurrency

| Operation | Isolation / lock | Why |
|---|---|---|
| Create draft | default (ReadCommitted) | no contention |
| Submit (number allocation) | `SELECT … FOR UPDATE` on the sequence row | duplicate numbers under concurrency |
| Approve + post | one transaction; `FOR UPDATE` on voucher row + balance rows in deterministic order (store, domain, item id) | deadlock avoidance and no double post |
| Goods receipt | one transaction; lock PO line + balance rows | over-receipt prevention |
| Farmer issue | one transaction; lock balance rows + ledger party row; verify hold | stock and wallet consistency |
| Withdrawal request | lock ledger party row; compute available; insert hold | two requests cannot both pass |
| Payment clear | lock invoice + payment rows; allocation sum ≤ payment amount | over-allocation prevention |
| Reversal | append-only; lock referenced document row | single reversal |

**Deadlock rule:** always acquire balance locks in a deterministic order (store id, then domain, then item id). **Retry rule:** serialization failures retry up to 3 times with jitter, then `409`. **Never** use `Serializable` for the whole request; lock only what the posting touches.

### 9.9 Background jobs

| Job | Use | Constraint |
|---|---|---|
| Statement generation | optional scheduled monthly statement | must reuse the same query service as the screen |
| Reconciliation report | nightly §W7 checks → log/alert | read-only |
| Email/notification | existing outbox | not a substitute for transactions |
| **Not allowed** | posting stock/money asynchronously after the HTTP response | breaks I-12; posting happens before commit |

### 9.10 Audit, soft delete, immutability

| Concern | Rule |
|---|---|
| Audit | every mutation writes `audit_logs` via the existing mechanism; approval writes `approval_history` |
| Soft delete | masters only (`ISoftDeletableAudit`); transactional documents are cancelled, never deleted |
| Immutability | submitted/approved documents, receipts, ledger rows and issued purchases cannot be edited |
| PII access | reveal events audited (`PiiRateLimitEvent` + reveal audit) |
| Sequence integrity | numbers never reused, never edited, gaps allowed |

### 9.11 Performance rules

1. List endpoints project to `ListItemDto` in SQL (`Select`), never load aggregates.
2. Index every FK + every filter/sort column used by a list (status, date, supplier, farmer, store).
3. Balance reads are single-row lookups by unique key, not aggregates over the ledger.
4. Availability queries take `itemRefIds` (bounded), not full table scans.
5. Dashboard/summary endpoints use a period filter and SQL aggregation; no N+1 over invoices/payments.
6. Cap page sizes and date ranges (e.g. statement range ≤ 1 FY unless explicitly allowed).

---

## 10. Database relationship and transaction strategy

### 10.1 Entity relationship overview (new transactional core)

```mermaid
erDiagram
  BUSINESS_PARTNER ||--o{ BUSINESS_PARTNER_ROLE : has
  BUSINESS_PARTNER ||--o| SUPPLIER : "1:1 profile"
  BUSINESS_PARTNER ||--o| BUYER : "1:1 profile"
  BUSINESS_PARTNER ||--o{ BP_BANK_ACCOUNT : owns
  FARMER ||--o{ FARMER_BANK_ACCOUNT : owns
  FARMER ||--o{ PURCHASE_VOUCHER : supplies
  PURCHASE_VOUCHER ||--|{ PURCHASE_VOUCHER_LINE : contains
  PURCHASE_VOUCHER ||--o{ APPROVAL_HISTORY : audited_by
  STORE ||--o{ STOCK_LEDGER : holds
  STOCK_LEDGER }o--|| STOCK_BALANCE : updates
  PARTY_LEDGER_ENTRY }o--|| FARMER : credits
  PARTY_LEDGER_ENTRY }o--|| SUPPLIER : owes
  FARMER ||--o{ WITHDRAWAL_REQUEST : requests
  WITHDRAWAL_REQUEST ||--o{ WALLET_HOLD : reserves
  SUPPLIER ||--o{ PURCHASE_ORDER : receives
  PURCHASE_ORDER ||--|{ PURCHASE_ORDER_LINE : contains
  PURCHASE_ORDER ||--o{ GOODS_RECEIPT : fulfilled_by
  GOODS_RECEIPT ||--|{ GOODS_RECEIPT_LINE : contains
  INPUT_PRODUCT ||--o{ INPUT_PRODUCT_BATCH : batched_as
  INPUT_PRODUCT ||--o{ PURCHASE_ORDER_LINE : ordered_as
  SUPPLIER ||--o{ SUPPLIER_INVOICE : invoices
  SUPPLIER_INVOICE ||--o{ PAYMENT_ALLOCATION : settled_by
  SUPPLIER_PAYMENT ||--o{ PAYMENT_ALLOCATION : allocates
  BUYER ||--o{ SALES_ORDER : places
  SALES_ORDER ||--|{ SALES_ORDER_LINE : contains
  SALES_ORDER ||--o{ STOCK_RESERVATION : reserves
  FARMER ||--o{ FARMER_PURCHASE : buys
  FARMER_PURCHASE ||--|{ FARMER_PURCHASE_LINE : contains
  FPC ||--o{ DOCUMENT_SEQUENCE : numbers
```

*(Rendered names are logical; physical tables use snake_case as listed in §6.1. `STOCK_LEDGER`/`STOCK_BALANCE` and `PARTY_LEDGER_ENTRY` are shared by all flows.)*

### 10.2 Table contracts

| Table | Key columns | Foreign keys | Unique | Indexes | Notes |
|---|---|---|---|---|---|
| `purchase_vouchers` | `id`, `fpc_id`, `reference`, `farmer_id`, `store_id`, `purchase_date`, `status`, `payment_method`, `subtotal`, `gst_amount`, `round_off`, `net_payable`, `amount_in_words`, `submitted_at_utc`, `approved_at_utc`, `approved_by_user_id`, snapshot farmer/bank fields | farmer, store, fpc | `(fpc_id, reference)` | `(fpc_id, status, purchase_date)`, `(farmer_id, purchase_date)` | approval status only; no delivery state |
| `purchase_voucher_lines` | `id`, `voucher_id`, `commodity_id`, `quantity`, `unit`, `quantity_in_base_unit`, `rate`, `gst_percent`, `line_amount`, snapshot names | voucher (cascade), commodity (restrict) | `(voucher_id, line_no)` | `(commodity_id)` | no edits after submit |
| `input_products` | `id`, `fpc_id`, `product_code`, `name`, `category_id`, `unit`, `gst_percent`, `is_active`, `tracks_batch`, `tracks_expiry` | fpc, category | `(fpc_id, product_code)` | `(fpc_id, is_active)`, trigram on name | one catalogue for F03/F04/F05 |
| `input_product_batches` | `id`, `input_product_id`, `batch_no`, `expiry_date`, `mrp` | product | `(input_product_id, batch_no)` | `(expiry_date)` | created at receipt |
| `input_product_prices` | `id`, `input_product_id`, `supplier_id?`, `rate`, `effective_from`, `effective_to` | product, supplier | `(input_product_id, supplier_id, effective_from)` | `(effective_from)` | snapshot rate on PO/issue |
| `purchase_orders` | `id`, `fpc_id`, `po_number`, `supplier_id`, `store_id`, `order_date`, `expected_date`, `status`, `subtotal`, `gst_amount`, `total` | supplier, store | `(fpc_id, po_number)` | `(fpc_id, status, order_date)`, `(supplier_id)` | status derived from receipts |
| `purchase_order_lines` | `id`, `po_id`, `input_product_id`, `ordered_qty`, `received_qty`, `unit`, `rate`, `gst_percent`, `line_amount` | po, product | `(po_id, line_no)` | `(input_product_id)` | `received_qty` maintained by receipts |
| `goods_receipts` | `id`, `fpc_id`, `inward_number`, `po_id`, `received_date`, `challan_no`, `received_by_user_id` | po | `(fpc_id, inward_number)` | `(po_id, received_date)` | immutable |
| `goods_receipt_lines` | `id`, `receipt_id`, `po_line_id`, `received_qty`, `batch_no`, `expiry_date`, `damaged_qty` | receipt, po_line | `(receipt_id, po_line_id, batch_no)` | `(po_line_id)` | no over-receipt |
| `inventory_stock_ledger` | `id`, `fpc_id`, `store_id`, `stock_domain`, `item_ref_id`, `commodity_id?`, `input_product_id?`, `batch_id?`, `movement_type`, `quantity`, `unit`, `quantity_in_base_unit`, `reference_type`, `reference_id`, `posted_at_utc`, `posted_by_user_id` | store, (soft) commodity/product/batch | `(reference_type, reference_id, item_ref_id, movement_type)` | `(fpc_id, store_id, stock_domain, item_ref_id)`, `(posted_at_utc)` | append-only |
| `inventory_stock_balances` | `id`, `fpc_id`, `store_id`, `stock_domain`, `item_ref_id`, `batch_id?`, `unit`, `on_hand_quantity`, `reserved_quantity`, `row_version` | store | `(fpc_id, store_id, stock_domain, item_ref_id, batch_id, unit)` | same key | never negative; optimistic concurrency |
| `stock_reservations` | `id`, `fpc_id`, `store_id`, `item_ref_id`, `batch_id?`, `quantity`, `reference_type`, `reference_id`, `status`, `expires_at_utc` | — | `(reference_type, reference_id, item_ref_id)` | `(status, expires_at_utc)` | F02 (+F04 if two-stage) |
| `party_ledger_entries` | `id`, `fpc_id`, `party_type`, `party_id`, `entry_date`, `entry_type`, `reference_type`, `reference_id`, `description`, `credit_amount`, `debit_amount`, `running_balance`, `posted_at_utc`, `posted_by_user_id` | — (polymorphic by design) | `(reference_type, reference_id, entry_type, party_type, party_id)` | `(fpc_id, party_type, party_id, entry_date)`, `(reference_type, reference_id)` | append-only, one writer |
| `farmer_wallet_holds` | `id`, `fpc_id`, `farmer_id`, `source_type`, `source_id`, `amount`, `status`, `created_at_utc`, `released_at_utc` | farmer | `(source_type, source_id)` | `(farmer_id, status)` | active holds reduce available |
| `withdrawal_requests` | `id`, `fpc_id`, `request_number`, `farmer_id`, `bank_account_id`, `amount`, `status`, `requested_at_utc`, `approved_by_user_id?`, `paid_at_utc?`, `payment_reference?`, `rejection_reason?` | farmer, bank account | `(fpc_id, request_number)` | `(farmer_id, status)` | hold created with request |
| `supplier_invoices` | `id`, `fpc_id`, `supplier_id`, `invoice_number`, `invoice_date`, `due_date`, `purchase_order_id?`, `receipt_id?`, `taxable_amount`, `gst_amount`, `total_amount`, `paid_amount`, `status` | supplier, po, receipt | `(supplier_id, invoice_number)` | `(fpc_id, status, due_date)`, `(supplier_id, invoice_date)` | number is the supplier's |
| `supplier_payments` | `id`, `fpc_id`, `supplier_id`, `payment_number`, `payment_date`, `mode`, `amount`, `bank_account_id`, `utr_reference`, `status`, `cleared_at_utc` | supplier, bank account | `(fpc_id, payment_number)`, `(fpc_id, utr_reference)` where not null | `(supplier_id, payment_date)` | `Pending`→`Cleared` |
| `supplier_payment_allocations` | `id`, `payment_id`, `invoice_id`, `amount` | payment, invoice | `(payment_id, invoice_id)` | `(invoice_id)` | sum ≤ payment amount |
| `sales_orders` | `id`, `fpc_id`, `so_number`, `buyer_id`, `store_id`, `order_date`, `status`, `subtotal`, `gst_amount`, `total`, `payment_terms_days`, snapshot buyer/credit | buyer, store | `(fpc_id, so_number)` | `(fpc_id, status, order_date)`, `(buyer_id)` | delivery out of scope |
| `sales_order_lines` | `id`, `order_id`, `sales_product_id`, `commodity_id`, `quantity`, `unit`, `rate`, `gst_percent`, `line_amount` | order, product | `(order_id, line_no)` | `(sales_product_id)` | — |
| `farmer_purchases` | `id`, `fpc_id`, `issue_number`, `farmer_id`, `store_id`, `purchase_date`, `status`, `payment_method`, `subtotal`, `gst_amount`, `total`, `wallet_balance_after?` | farmer, store | `(fpc_id, issue_number)` | `(farmer_id, purchase_date)`, `(fpc_id, status)` | atomic issue |
| `farmer_purchase_lines` | `id`, `purchase_id`, `input_product_id`, `batch_id?`, `quantity`, `unit`, `rate`, `gst_percent`, `line_amount` | purchase, product | `(purchase_id, line_no)` | `(input_product_id)` | — |
| `fpc_document_sequences` | `fpc_id`, `document_type`, `last_number`, `updated_at_utc` | fpc | PK `(fpc_id, document_type)` | — | `FOR UPDATE` on allocation |

All tables: `fpc_id NOT NULL`, `created_at_utc`, `created_by_user_id`, `updated_at_utc`, `updated_by_user_id` (where mutable), no soft-delete on transactional rows.

### 10.3 Transaction boundaries (what must be atomic)

| Operation | All-or-nothing contents | Never split |
|---|---|---|
| Create draft (F01/F12/F16/F21) | header + lines | — |
| Submit (F02/F13) | status + number allocation + snapshot + (reservation) | number must not be allocated outside the transaction |
| Approve + post (F04/F05) | status + approval history + stock movements + balances + ledger credit + wallet availability | **the four effects are one transaction** |
| Reject (F04) | status + history + audit | no stock/money |
| PO checkout (F16) | header + lines + number + snapshot | — |
| Goods receipt (F19) | receipt + lines + stock movements + balances + PO received_qty + PO status | posting inside the same transaction |
| Farmer issue (F21) | purchase + lines + stock out + balances + ledger debit/hold + number + snapshot | wallet and stock must not diverge |
| Withdrawal request (F10) | request + hold | availability check under lock |
| Withdrawal pay (F09) | status + ledger debit + hold release + audit | — |
| Invoice record (F25) | invoice + ledger credit | invoice without ledger = no payable |
| Payment clear (F26) | payment status + allocation + ledger debit + invoice paid_amount/status | allocation sum validated |
| Statement (F27) | number allocation + snapshot (if persisted) | reading ledger/payments is a consistent snapshot |
| Reversal | ledger reversal + stock reversal + document flag | one reversal per document |

### 10.4 Posting rules (sign conventions)

**Stock** (`inventory_stock_ledger`, `on_hand_quantity`):

| Domain | Movement | Effect on balance | Posted when |
|---|---|---|---|
| Produce | `Inward` | `+ quantity_in_base_unit` | voucher approved (F05) |
| Produce | `Outward` | `− quantity` | sale dispatch (future) — reservation does not move stock |
| Input | `Inward` | `+ quantity` | goods receipt (F19) |
| Input | `Outward` | `− quantity` | farmer issue (F21) |
| any | `Reversal` | inverse of the original | explicit reversal with reason |

**Party ledger** (`party_ledger_entries`):

| Event | Party | Entry | Effect on payable/credit |
|---|---|---|---|
| Purchase voucher approved | Farmer | **credit** net payable | farmer is owed |
| Withdrawal paid | Farmer | **debit** amount | farmer is owed less |
| Farmer purchase (wallet) | Farmer | **debit** total | farmer is owed less |
| Supplier invoice recorded | Supplier | **credit** total | FPC owes supplier |
| Supplier payment cleared | Supplier | **debit** amount | FPC owes less |
| Opening balance | either | `Opening` credit/debit | carried forward |

`running_balance` is written by M6 after each entry. For farmers, positive balance = FPC owes farmer. For suppliers, positive balance = FPC owes supplier (payable). Both are “credit positive” — document the convention once and never flip it per screen.

**Worked example (illustrative, from the reference data):** invoice `45,000` → credit; payment `10,000` → debit; running `35,000`. Four invoices totalling `1,56,564` and five payments totalling `1,37,814` must produce closing `18,750` on F25, F23 and F27 — the screens in the document disagree, so this reconciliation is an acceptance test, not a cosmetic detail.

### 10.5 Number allocation

| Type | Format | Allocated by | First consumer |
|---|---|---|---|
| Produce purchase receipt | `PUR-RCP-<FY>-<seq>` | M8 at submit | F02 |
| Supplier purchase order | `PO-<FY>-<seq>` | M8 at checkout | F16 |
| Inward voucher | `PUR-IN-<FY>-<seq>` | M8 at receipt | F19 |
| Supplier payment | `PAY-<FY>-<seq>` | M8 at payment create | F26 |
| Supplier statement | `STMT-<CODE>-<FY>-<MMDD>` | M8 at statement issue | F27 |
| Sales order | `SO-<FY>-<seq>` | M8 at submit | F13 |
| Farmer issue | **open** (title/number contested) | M8 | F21 |
| Supplier invoice | none — external `UAI/26-27/081` stored as-is | supplier | F25 |

Rules: one row per `(fpc_id, document_type)`; `last_number` incremented under `FOR UPDATE`; gaps are acceptable; numbers are never reused, never edited, and never derived from row counts.

### 10.6 Tenant isolation and migration checklist (every new table)

| Step | Requirement |
|---|---|
| 1 | Table carries `fpc_id` (Guid, NOT NULL) and the entity implements `IMustHaveTenant` |
| 2 | Migration enables row-level security and creates `fpc_tenant_isolation_policy` (copy the stores migration block) |
| 3 | `FpcDbContext` applies the global tenant filter; `SaveChanges` stamps `fpc_id` from `ITenantContext` |
| 4 | Indexes lead with `fpc_id` when the query is tenant-scoped |
| 5 | Unique constraints include `fpc_id` (never a global unique on a business code) |
| 6 | Test: two tenants, same business code, both insert successfully; query as tenant A returns zero of tenant B |
| 7 | `dotnet ef migrations script` reviewed: no table creation without RLS |

### 10.7 Prohibited duplicates (already decided)

| Must not create | Use instead |
|---|---|
| `supplier_ledger_entries` / `farmer_ledger_entries` | `party_ledger_entries` + `party_type` |
| `inventory_events` / `input_stock_balances` | `inventory_stock_ledger` + `inventory_stock_balances` + `stock_domain` |
| a second supplier/buyer organisation table | `business_partners` + roles + 1:1 profiles |
| a second input product table for farmers | `input_products` (owned by F03) |
| `purchase_payment_method` enum | `PaymentMethod` |
| per-flow document number columns with ad-hoc formats | `fpc_document_sequences` |
| per-screen total columns recomputed differently | one calculator (M1) + stored totals on the document |
| a `stock_movements` table per flow | the shared ledger |

### 10.8 Consistency queries (used by §W7 and tests)

```sql
-- 1. balance equals sum of movements
SELECT b.store_id, b.stock_domain, b.item_ref_id, b.unit, b.on_hand_quantity,
       COALESCE(SUM(CASE l.movement_type WHEN 'Inward' THEN l.quantity_in_base_unit
                                        WHEN 'Outward' THEN -l.quantity_in_base_unit
                                        ELSE l.quantity_in_base_unit END), 0) AS movement_sum
FROM inventory_stock_balances b
LEFT JOIN inventory_stock_ledger l
  ON l.fpc_id = b.fpc_id AND l.store_id = b.store_id
 AND l.stock_domain = b.stock_domain AND l.item_ref_id = b.item_ref_id
GROUP BY b.id
HAVING b.on_hand_quantity <> COALESCE(SUM(...), 0);

-- 2. ledger closing equals credit minus debit
SELECT party_type, party_id, SUM(credit_amount - debit_amount) AS closing
FROM party_ledger_entries WHERE fpc_id = @fpc
GROUP BY party_type, party_id;

-- 3. document numbers unique per type
SELECT fpc_id, document_type, last_number FROM fpc_document_sequences
WHERE last_number < (SELECT COUNT(*) FROM ...);  -- sanity only
```

(Exact SQL belongs in the reconciliation service; the shapes above are the required invariants.)

---

## 11. Security and tenant-isolation strategy

### 11.1 Security model in one paragraph

Every request is authenticated by HttpOnly cookies, resolved to a user, an active role and an active FPC membership. Authorization is permission-based at the action level and tenant-based at the database level (RLS). Sensitive data (mobile numbers, bank accounts) is encrypted at rest and masked in transit unless explicitly revealed with an audited permission. Money and stock mutations are idempotent, audited, and reject impossible states (negative stock, over-payment, double approval). Cross-tenant access is a read-only TsfAdmin capability, never a write path.

### 11.2 Permission matrix

| Feature | View | Create | Submit/Issue | Approve/Clear | Pay | Reveal PII |
|---|---|---|---|---|---|---|
| F01/F02 procurement | `procurement.purchase:view` | `:create` | `:submit` | — | — | optional |
| F04 approvals | `:view` | — | — | `procurement.purchase:approve` | — | — |
| F06–F08 farmer views | `finance.farmer:view` | — | — | — | — | `pii:reveal` |
| F09/F10 withdrawals | `finance.withdrawal:view` | `:create` | — | `:approve` | `:pay` | `pii:reveal` |
| F11 bank accounts | `bank_account:view` (existing) | — | — | — | — | `pii:reveal` |
| F12–F14 sales | `sales.order:view` | `:create` | `:submit` | — | — | — |
| F15 catalogue | `catalog.input:view` | `:manage` | — | — | — | — |
| F16–F19 supplier procurement | `procurement.po:view`, `procurement.receipt:view` | `procurement.po:create`, `procurement.receipt:create` | — | — | — | — |
| F20–F22 farmer purchases | `farmerpurchase:view` | `:create` | `:issue` | — | — | optional |
| F23–F27 supplier finance | `finance.supplier:view` | `finance.supplier_invoice:create`, `finance.supplier_payment:create` | — | `finance.supplier_payment:approve` | — | `pii:reveal` |

**Rules:** actions hidden in the UI **and** blocked on the server; no permission implies another except where the backend explicitly composes them; `TsfAdmin` gets `view` only.

### 11.3 Known authorization gaps (must be resolved before the related screen)

| Gap | Impact | Decision |
|---|---|---|
| `Accountant` role has zero permissions and is not in `IsAllowedRole` | the approval screen cannot show "Admin / Accountant" | **D-11** |
| No segregation-of-duties rule | the same user can submit and approve | **D-11** |
| No permission for statement generation | F27 would be `FpcAdmin`-only implicitly | define `finance.statement:generate` |
| Farmer portal role not routed | F20–F22 assumed to be FPC-counter screens | **D-13** |
| TsfAdmin cross-tenant read on new endpoints | forgetting `[AllowCrossTenant]` gives 404 for admin views | decide per endpoint, document it |

### 11.4 Tenant isolation

| Layer | Control | Verification |
|---|---|---|
| Session | membership check before resolving `ActiveFpcId` | cannot set an arbitrary `fpc_id` header |
| Query | global filter on `IMustHaveTenant` | unit test with two tenants |
| Database | RLS `fpc_tenant_isolation_policy` | integration test: `SET app.fpc_id` A, query B's row → 0 rows |
| Writes | `fpc_id` stamped from context, not from the request body | DTOs must not contain `fpcId` for tenant writes |
| Cross-tenant | `[AllowCrossTenant]` reads only | grep every new controller for the attribute |
| Documents | generated server-side from tenant-scoped data | no public storage URLs |

**Test to add in every phase:** create one record in tenant A and one in tenant B with the same business code; list/filter/export as A; assert only A's row appears and that a direct `GET` by B's id returns `404`.

### 11.5 PII, bank data and documents

| Concern | Rule |
|---|---|
| Bank numbers | encrypted (AES-256-GCM) + blind index + last4, exactly like `FarmerBankAccount`/`BusinessPartnerBankAccount`; never log the plain value |
| Mobile/landline | masked in list and profile requests; reveal requires `pii:reveal` and is audited |
| Document access | only via authenticated endpoints scoped to tenant + entity; no direct storage URLs |
| Generated documents | render from a snapshot DTO; include only data the requester may see |
| Export (CSV) | masked by default; reveal requires permission; exports are audited |
| Logs | no PII, no account numbers, no tokens; trace id only |

### 11.6 Input, injection and mass-assignment

1. DTOs are explicit; entities are never bound from requests (prevents mass assignment of `status`, `fpc_id`, `approved_by`).
2. Status transitions are server-decided; a client cannot send `status`.
3. All SQL through EF/LINQ; `sortBy` whitelisted; raw SQL only in migrations/reconciliation with parameters.
4. File uploads validated by type/size and stored through the existing storage abstraction.
5. Idempotency keys are scoped to user + endpoint; replays return the stored response.
6. Rate-limit PII reveal (existing `PiiRateLimitEvent` pattern) and login/2FA (existing).

### 11.7 Audit and segregation of duties

| Event | Audit content |
|---|---|
| Submit / approve / reject | actor, timestamp, before/after status, reason |
| Posting | document reference, movements, ledger entries, actor |
| Payment clear | payment, allocations, UTR, actor |
| Withdrawal pay | request, amount, reference, actor |
| PII reveal | actor, entity, field, timestamp, purpose |
| Reversal | reason, approver, original reference |

**SoD recommendation (D-11):** submitter ≠ approver for procurement; payment creator ≠ clearer for supplier payments; withdrawal requester ≠ payer. If not approved, record the accepted risk explicitly in the plan and UI copy.

### 11.8 Security checklist per feature (gate before “done”)

- [ ] Every action has `[RequirePermission]`; no anonymous endpoint.
- [ ] Tenant comes from context; DTO has no `fpcId` write path.
- [ ] RLS policy exists and is tested with two tenants.
- [ ] No entity binding; status not client-settable.
- [ ] Money/stock mutations are idempotent and audited.
- [ ] PII masked; reveal audited; logs clean.
- [ ] Documents authorized and snapshot-based.
- [ ] `409` codes are specific; no stack traces leak.
- [ ] Existing screens (farmers, stores, buyers, suppliers, shareholders) still work — regression check.

---

## 12. Phased implementation roadmap

### 12.0 Why this order (and not by feature name)

The graph in §4 determines the order. The three hard facts that force it:

1. **Money and stock engines precede every screen.** 24 features display money, 6 move stock, 2 write ledgers. Retrofitting M1/M2/M5/M6 after F01 ships would require rewriting every document and ledger row.
2. **Produce stock exists only after approval posting.** F12–F14 cannot be built meaningfully before F05, even though their screens look independent.
3. **The input catalogue is owned by flow 03.** F20–F22 are cheap only after F15–F19 exist; building them earlier forces a second product table.

**Dependency-safe order:** `P0 → P1 (F01–F03) → P2 (F04–F05) → P3 (F07–F08, F06 parallel) → P4 (F11–F10–F09) → P5 (F15–F19) → P6 (F23–F27) → P7 (F12–F14) → P8 (F20–F22) → P9 hardening`.

### 12.1 Phase gates

| Gate | Meaning | Evidence |
|---|---|---|
| **G0** | decisions recorded (§15.1 items required by the phase) | signed decision note, no `[PROPOSED]` left in the phase's scope |
| **G1** | shared components exist and are tested | component tests pass, no feature-specific logic inside |
| **G2** | schema + RLS migrated and verified | migration applied on a clean DB, two-tenant test green |
| **G3** | services + posting atomicity proven | backend tests for double-post, negative balance, rollback |
| **G4** | APIs contracted and authorized | endpoint tests: 401/403/200/409 cases |
| **G5** | frontend integrated | forms validate, tags invalidate, loading/empty/error states present |
| **G6** | end-to-end flow verified | the phase's §14 scenarios pass |
| **G7** | regression | existing suites for farmers/surveys/stores/buyers/suppliers/shareholders pass |

A phase is **not done** until G0–G7 are recorded in its checklist.

---

### P0 — Platform foundations (no feature screens)

| Field | Detail |
|---|---|
| **Features** | none (enables F01–F27) |
| **Prerequisites** | decisions D-01, D-05, D-08, D-09, D-10; `Permissions` naming convention approved |
| **Shared components** | backlog items 1–13 from §7.3 (StatCard, MoneyValue, CurrencyInput, AmountInWords, EntitySelect, StatusBadge, QuantityUnitField, QuantityStepper, SegmentedChoice, PaymentMethodSelector, TotalsCard, ReadOnlyLineTable, DynamicRowTable) + `TabNav`/`FilterPills`/`PageHeader` if not already built |
| **Backend** | M1 `MoneyCalculator` (+ GST, rounding, words); M2 `UnitConverter`; M8 `DocumentNumberService` + `fpc_document_sequences`; M5 `StockPostingService` + both stock tables; M6 `PartyLedgerService` + `party_ledger_entries`; M7 `WalletHoldService` + `farmer_wallet_holds`; M3 document snapshot/dto shell; M4 posting transaction helper |
| **APIs** | internal only: `/inventory/availability`, `/party-ledger/{type}/{id}` (read models for later phases) |
| **DB** | `fpc_document_sequences`, `inventory_stock_ledger`, `inventory_stock_balances`, `party_ledger_entries`, `farmer_wallet_holds` (+ enums, indexes, RLS) |
| **Frontend steps** | create `src/shared/validation/` builders; add tag types (§8.2); add shared `ApiResponse<T>` type to `src/shared/types`; component stories/tests |
| **Backend steps** | interfaces → implementations → DI → migration → unit tests for rounding, conversion, idempotent posting, negative balance rejection |
| **Depends on** | nothing |
| **Dependents** | every phase |
| **Acceptance tests** | rounding table (quantities × rates × GST), quintal conversion, word conversion; posting twice with the same reference → one movement; insufficient stock → `409` and no balance change; two-tenant RLS test |
| **Completion** | G0–G3, G7; no feature may bypass these services (grep for direct table writes) |

---

### P1 — Produce purchase entry, review, document (F01–F03)

| Field | Detail |
|---|---|
| **Features** | F01, F02, F03 |
| **Prerequisites** | P0 complete; farmer/commodity/store masters (exist); D-01 godown mapping, D-10 GST source, D-12 settlement timing |
| **Shared components** | `PageHeader`, `StageStepper`, `DynamicRowTable`, `EntitySelect`, `QuantityUnitField`, `TotalsCard`, `MoneyValue`, `AmountInWords`, `DocumentPreviewModal`, `DocumentLetterhead`, `ReadOnlyLineTable` |
| **Backend** | `purchase_vouchers` + lines; `ProcurementService` (create/update/submit/get/list); number `PUR-RCP`; snapshot columns; `PurchasesController` |
| **APIs** | §8.4 procurement list § (create/update/submit/get/document) |
| **DB** | purchase tables + RLS + indexes; no stock/money yet |
| **Frontend steps** | entry page with dynamic rows and inline errors; review page read-only + submit; document modal + print; RTK Query module + tags; route registration + navigation item |
| **Backend steps** | service + DTOs + validators; submit allocates number inside transaction; document DTO builder; permission seeds (3 sites) |
| **Depends on** | P0 |
| **Dependents** | F04, F05, F07, F08 |
| **Acceptance tests** | draft → submit → number assigned once; edit draft recomputes totals; print shows the same totals as review; second submit returns `409`/original; invalid farmer/unit/rate rejected with field errors |
| **Completion** | G0–G5, G7; the voucher exists with a snapshot and a number; no ledger/stock written yet |

---

### P2 — Approval and posting (F04–F05)

| Field | Detail |
|---|---|
| **Features** | F04, F05 |
| **Prerequisites** | P1; D-11 approver role/SoD; D-05 reversal policy |
| **Shared components** | `FilterPills`, `TabNav`(queue counts), `ConfirmationModal` (reject reason), `StatusBadge`, `StatCard` for queue KPIs |
| **Backend** | approval endpoints; `ProcurementPostingService` orchestrating M5 + M6 in one transaction; `approval_history`; rejection reason; idempotent approve |
| **APIs** | `/purchases/approvals`, `/purchases/{id}/approve`, `/purchases/{id}/reject` |
| **DB** | `approval_history` (exists) + status transitions; stock + ledger rows written by services |
| **Frontend steps** | approval queue page with filters and counts; approve/reject with confirmation; post-approval refresh of voucher and (future) ledger tags; role-based visibility |
| **Backend steps** | transaction wrapper; row locks; posting tests; audit entries; permission seeds |
| **Depends on** | P1, P0 engines |
| **Dependents** | F07, F08, F12, F25 (ledger mechanics) |
| **Acceptance tests** | approve posts stock + credit exactly once; reject posts nothing and requires reason; concurrent double-approve → one posting; stock balance equals movement; farmer balance equals credit; rollback on failure leaves status `Submitted` |
| **Completion** | G0–G6; a farmer's ledger shows the credit immediately after approval |

---

### P3 — Farmer finance read models (F07–F08) and overview (F06)

| Field | Detail |
|---|---|
| **Features** | F07, F08 (+F06 in parallel — read-only over existing masters) |
| **Prerequisites** | P2 (posted data exists) |
| **Shared components** | `StatCardGrid`, `LedgerTable`, `LedgerSummaryCards`, `WalletDeltaCards`, `PeriodSelector`, `Pagination`, `EmptyState` |
| **Backend** | `FarmerFinanceQueryService`: KPI summary, transactions list, ledger with opening/closing; `FarmersController` read reuse for F06 |
| **APIs** | `/farmers/{id}/finance/summary`, `/farmers/{id}/transactions`, `/party-ledger/Farmer/{id}`, `/farmers/{id}/balance` |
| **DB** | read-only; indexes on ledger `(fpc_id, party_type, party_id, entry_date)` |
| **Frontend steps** | farmer profile tabs (`overview`, `transactions`, `ledger`); KPI cards; journal with running balance; date filters in query string |
| **Backend steps** | SQL projections (no entity loads); period validation; pagination |
| **Depends on** | P2 |
| **Dependents** | F10/F09 (available balance), F21 (wallet debit visible) |
| **Acceptance tests** | ledger running balance equals credit−debit after each row; period filter changes opening balance correctly; totals match documents; two-tenant isolation; F06 shows registration data only |
| **Completion** | G0–G6; a user can trace a voucher to its ledger entry and back |

---

### P4 — Money out: bank accounts, withdrawal, history (F11, F10, F09)

| Field | Detail |
|---|---|
| **Features** | F11 (read), F10, F09 |
| **Prerequisites** | P3; D-08 balance vocabulary finalized |
| **Shared components** | `BankAccountSummary`, `CurrencyInput`, `ConfirmationModal`, `StatusBadge`, `FilterPills` |
| **Backend** | `withdrawal_requests`; hold creation within the same transaction; approve/reject/pay; ledger debit on pay; available-balance computation in M6/M7 |
| **APIs** | `/withdrawals` (list/create/approve/reject/pay), existing `/member-bank-accounts` |
| **DB** | `withdrawal_requests`, holds; unique request number |
| **Frontend steps** | withdrawal history table with states; new-withdrawal form with available amount and verified accounts only; success/error states; ledger refresh |
| **Backend steps** | locking to prevent double spend; permission seeds; audit |
| **Depends on** | P3 |
| **Dependents** | F22 (wallet debit pattern) |
| **Acceptance tests** | request > available → `409` with figures; two concurrent requests → only one hold; reject releases hold; pay writes debit once; rejection after pay forbidden; bank account not verified → blocked |
| **Completion** | G0–G6; available balance and ledger agree after every transition |

---

### P5 — Input catalogue and supplier procurement (F15–F19)

| Field | Detail |
|---|---|
| **Features** | F15, F16, F17, F18, F19 |
| **Prerequisites** | P0 (M1/M2/M5/M8); D-07 PO vs inward numbering, catalogue ownership, store mapping |
| **Shared components** | `ProductCard`, `CartPanel`, `AddItemComposer`, `QuantityStepper`, `TotalsCard`, `SupplierSummaryCard`, `StoreSelectCard`, `DocumentPreviewModal`, `ReceiveQuantityTable`, `FilterPills`, `StatCardGrid` |
| **Backend** | `input_products`, batches, prices, supplier links; PO tables; receipt tables; inward posting; PO status derivation; `PO`/`PUR-IN` numbers |
| **APIs** | `/input-products`, `/purchase-orders` (+document/cancel), `/goods-receipts` |
| **DB** | catalogue + PO + receipt tables + RLS; stock rows for inputs |
| **Frontend steps** | catalogue with search/filter/availability; cart; checkout; PO document; tracking with KPIs and Receive action; receipt form with per-line received qty/batch/expiry |
| **Backend steps** | price snapshot; over-receipt validation; partial receipt status; posting via M5; tests |
| **Depends on** | P0; masters |
| **Dependents** | F20–F22, F24, F25 |
| **Acceptance tests** | PO total = lines incl. GST; receipt of partial qty → `PartiallyReceived`; full → `Received`; over-receipt rejected; duplicate challan handling as documented; stock inward = received qty; input stock visible to availability |
| **Completion** | G0–G6; an input product can be ordered, received, and appears in stock |

---

### P6 — Supplier finance (F23–F27)

| Field | Detail |
|---|---|
| **Features** | F23, F24, F25, F26, F27 |
| **Prerequisites** | P5 (receipts exist); D-04 invoice source, D-09 opening balance, D-14 statement persistence |
| **Shared components** | `PartnerProfileLayout` tab prop, `LedgerTable`, `LedgerSummaryCards`, `PeriodSelector`, `CategorySplitChart`, `BankVerificationCard`, `PaymentHistoryTable` (as `LedgerTable` variant), `StatementDocument`, `ExportButton` |
| **Backend** | invoices, payments, allocations, payable ledger posting, verification columns, statement number/snapshot; supplier finance query service |
| **APIs** | §8.4 supplier finance group + bank verification |
| **DB** | invoice/payment/allocation tables; verification columns; RLS |
| **Frontend steps** | supplier profile tabs: purchase history, ledger, bank accounts, statement; payment dialog; statement print; overview KPIs fed by one summary API |
| **Backend steps** | allocation validation; ledger credit/debit; invoice status derivation; due dates from terms; statement period query |
| **Depends on** | P5, P0 ledger |
| **Dependents** | none (terminal flow) |
| **Acceptance tests** | invoiced − paid = payable on F23, F25, F27 (identical); payment allocation cannot exceed amount; duplicate supplier invoice number rejected; statement number issued once; buyer profile unchanged (tabs prop regression) |
| **Completion** | G0–G7; the reference arithmetic (1,56,564 / 1,37,814 / 18,750) reconciles on all three screens |

---

### P7 — Buyer sales (F12–F14)

| Field | Detail |
|---|---|
| **Features** | F12, F13, F14 |
| **Prerequisites** | P2 (produce stock exists); D-02 produce SKU model, D-04 stock timing, D-06 credit policy |
| **Shared components** | `AddItemComposer`, `ReadOnlyLineTable`, `TotalsCard`, `EntitySelect`, `DocumentPreviewModal`, `StatusBadge` |
| **Backend** | `sales_product_skus` (if approved), sales orders + lines, reservation (or immediate deduction), SO numbering, credit check service |
| **APIs** | `/sales-products`, `/sales-orders` (+submit/document), `/inventory/availability`, `/buyers/{id}/credit-status` |
| **DB** | sales tables + reservation table (if approved) + RLS |
| **Frontend steps** | sale entry from availability; review with credit block; submit; document |
| **Backend steps** | availability query; reservation/consumption per decision; credit evaluation; tests |
| **Depends on** | P2 |
| **Dependents** | future receivables (out of scope) |
| **Acceptance tests** | cannot sell more than available; reserved stock reduces availability; cancel releases; document is a sales order (not “purchase order”); credit policy behaves as configured |
| **Completion** | G0–G6; produce stock decreases (or is reserved) exactly once per order |

---

### P8 — Farmer orders inputs (F20–F22)

| Field | Detail |
|---|---|
| **Features** | F20, F21, F22 |
| **Prerequisites** | P5 (catalogue + input stock), P2/P4 (ledger + wallet), D-03 stage model, D-15 document title, D-13 portal decision |
| **Shared components** | `ProductCard`, `CartPanel`, `PaymentMethodSelector`, `ReadOnlyLineTable`, `WalletDeltaCards`, `DocumentPreviewModal` |
| **Backend** | farmer purchases + lines; atomic issue; stock outward; ledger debit / cash receipt; issue numbering; document |
| **APIs** | `/farmer-purchases` (+issue/cancel/document) |
| **DB** | farmer purchase tables; stock + ledger writes via services |
| **Frontend steps** | farmer selection + store; catalogue with store availability; cart; review with balance; issue confirmation with wallet cards; receipt |
| **Backend steps** | atomicity of stock + money; insufficient-stock/insufficient-balance `409`; permission seeds |
| **Depends on** | P5, P4 |
| **Dependents** | none |
| **Acceptance tests** | issue moves stock and money together or not at all; wallet mode blocked when available < total; cash/UPI produce the documented ledger effect; reprint identical; document title correct |
| **Completion** | G0–G6; farmer ledger shows the debit and stock decreased by the issued qty |

---

### P9 — Hardening and release readiness

| Field | Detail |
|---|---|
| **Features** | all |
| **Prerequisites** | P1–P8 |
| **Shared components** | none new; polish only (no redesign) |
| **Backend** | reconciliation endpoints/jobs; performance indexes; pagination caps |
| **APIs** | reconciliation reads; export endpoints if approved |
| **DB** | index review from real query plans; constraint audit |
| **Frontend steps** | accessibility pass (labels, focus, keyboard), empty/error copy, print parity check |
| **Backend steps** | load test list endpoints; N+1 audit; log hygiene |
| **Depends on** | all phases |
| **Dependents** | release |
| **Acceptance tests** | full scenario catalogue §14.2; RLS across all new tables; print parity; regression suite for existing modules; rollback rehearsal |
| **Completion** | all gates G0–G7 for every phase; no open blocking decision |

### 12.2 Parallelisation that is safe

| Can run together | Why |
|---|---|
| F06 with P1–P4 | read-only over existing masters |
| P5 (F15–F19) with P3/P4 | shares only the platform layer |
| P6 (F23–F27) with P7 (F12–F14) | different domains; both depend on earlier phases |
| Shared component backlog with P0 | components do not depend on backend |

**Cannot run together:** F04/F05 before F02; F12 before F05; F20 before F19; F25 before F24 (needs purchase value); F27 before F25/F26.

### 12.3 Definition of done (per phase, beyond tests)

1. Checklist updated with every gate marked and evidence linked.
2. Feature plan updated where reality diverged (with a dated note, not a silent edit).
3. `npm run lint`, `npm run build`, `dotnet build` clean; new backend tests pass.
4. No TODO left in posted code paths; no `[PROPOSED]` behaviour coded without a recorded decision.
5. Documentation index updated if a new document was created.

---

## 13. Individual feature implementation instructions

This is the **only** workflow an AI coding assistant may follow when implementing a feature. Deviating (skipping reads, inventing architecture, implementing adjacent features) is a failure even if the code runs.

### 13.1 Copy-paste instruction template

```text
You are implementing ONE feature of the FPC platform: <FEATURE ID + NAME>.

MANDATORY CONTEXT (read before writing any code):
1. docs/implementation-plans/05-master-feature-integration-and-implementation-blueprint.md
   — §0 authority, §1 invariants, §2 module map, §3 integration matrix,
     §6 ownership, §8/§9 contracts, §10 transactions, §12 phase gate.
2. docs/implementation-plans/features/<flow>/<flow>-implementation-plan.md
   — the feature's own sections (screens, fields, rules, API, DB, AC).
3. docs/implementation-plans/features/<flow>/<flow>-checklist.md
   — the definition of done; you will tick items with evidence.
4. Frontend and backend code for every existing component, service, endpoint
   and table the plan says to reuse. Verify, do not assume.

WORK (in this order):
1. Read the four sources above. Produce a 10-line plan naming: feature ID,
   phase, dependencies, files you will create, files you will modify,
   shared components you will use, and the decisions that are still open.
2. STOP if any required decision is unrecorded (§13.3 conflict protocol).
3. Implement backend first: entities/config → migration (+RLS) → application
   interface → service → controller → permissions (3 sites) → tests.
4. Implement frontend: endpoints module → api module → schema → components
   → page → route → navigation entry → tests.
5. Integrate: invalidate the tags in §8.3; verify dependent screens update.
6. Verify: run the phase gate checks (G0–G6) that apply; run the smallest
   relevant test command; confirm no existing screen changed behaviour.
7. Update the checklist (tick + evidence) and the plan only where reality
   differed (dated note).
8. Report using the format in §13.5.

HARD RULES:
- Implement only this feature's scope. Do not build adjacent features.
- Do not redesign architecture, add libraries, change existing UI, or
  duplicate a shared component/table/service.
- Never write stock, ledger, sequence or balance rows directly.
- Never trust client-computed money, totals, availability or balances.
- Preserve all existing screens and their tests.
- If the blueprint, the plan, the requirements and the code disagree in a
  way that forces an architectural choice: STOP and report (§13.3).
```

### 13.2 Pre-flight checklist (answer in writing before coding)

| # | Question | Evidence required |
|---|---|---|
| 1 | Which feature ID and which phase? | §2/§12 row |
| 2 | Which decisions are still open for this phase? | §15.1 |
| 3 | Which tables does it own, and which does it only read? | §6.1 |
| 4 | Which shared services does it call (stock/ledger/number/document)? | §9.2 |
| 5 | Which existing components/pages must be reused unchanged? | §7.2 |
| 6 | Which endpoints already exist vs must be created? | §8.4 |
| 7 | Which tag types must be added/invalidated? | §8.2/§8.3 |
| 8 | Which permissions must be seeded (three sites)? | §9.7 |
| 9 | What are the atomic operations and their locks? | §10.3/§9.8 |
| 10 | Which test scenarios from §14.2 cover this feature? | §14.2 |

### 13.3 Conflict protocol (stop and report)

Stop **before** writing code or making an architectural decision when:

- a required value/rule is not settled (`[PROPOSED]`, open question, contradictory screens);
- the plan contradicts the blueprint (ownership, table names, API shape, status vocabulary);
- the code contradicts the plan (component/service missing, different signature);
- implementing the requirement would need a new shared table/service/component not in §6/§7;
- the requirement implies changing an existing screen's behaviour.

Report exactly this:

```text
CONFLICT
- Feature: <ID + name>
- Sources in conflict: <blueprint §x> vs <plan §y> vs <file:line> vs <docx §z>
- What each says: <one line each>
- Why it blocks: <the architectural choice it forces>
- Options: A) … B) … (with impact)
- Recommendation: <one option + reason>
- Work completed so far: <none | list>
STATUS: BLOCKED — waiting for a decision
```

Never pick silently, never “temporarily” duplicate a table/component, never leave a TODO in a posting path.

### 13.4 Scope discipline

| Allowed | Not allowed |
|---|---|
| the feature's screens, API, service, tables, tests | “while I was here” refactors of unrelated modules |
| additive props on shared components | restyling existing screens |
| new shared component **listed in §7.3** | inventing a new shared component for one screen |
| fixing a defect the feature directly hits, with a note | opportunistic dependency upgrades |
| documentation updates for this feature | rewriting another feature's plan |

### 13.5 Completion report format

```text
FEATURE: <ID + name>   PHASE: <P#>   STATUS: <done | partially done | blocked>

IMPLEMENTED
- Backend: <files, entities, services, endpoints, permission seeds>
- Frontend: <files, components reused, pages, routes, tags>
- Database: <migration name, tables, indexes, RLS verified>

INTEGRATION
- Consumes: <features/services and how>
- Consumed by: <features and how they see the new data>
- Cache invalidation: <tags>

VERIFIED
- <command run> → <result>
- Tests added: <list>
- Scenarios from §14.2: <IDs + pass/fail>

DEVIATIONS
- <what differed from the plan and why, or “none”>

OPEN / RISKS
- <decisions still needed, known limitations, untested paths>

CHECKLIST: <x/y items ticked, list of unticked with reason>
```

### 13.6 Filled example (F01 — for reference only)

```text
FEATURE: F01 Procurement purchase entry   PHASE: P1   STATUS: ready to start (blocked on D-01)
Reads: blueprint §2/§3/§6/§8/§10, PP §4/§5/§7/§10–§13/§18.
Owns: purchase_vouchers, purchase_voucher_lines.
Reads (never writes): farmers, commodities, stores, fpc_document_sequences (via M8).
Shared: PageHeader, StageStepper, DynamicRowTable, EntitySelect, QuantityUnitField,
        TotalsCard, MoneyValue, StatusBadge; schemas from shared/validation.
Endpoints: POST/PUT/GET /purchases, GET /purchases/{id}, POST /purchases/preview (optional).
Tags: provides Voucher (LIST + id); invalidates nothing yet (draft only).
Permissions: procurement.purchase:view|create (seed in 3 sites).
Atomic: create draft = header+lines; no number, no stock, no ledger.
Open decisions: D-01 (godown), D-10 (GST), D-12 (settlement timing affects the
        payment-method block only — do not implement settlement here).
Tests: validation table (qty/unit/rate), totals = server preview, tenant isolation.
```

---

## 14. Integration and regression testing strategy

### 14.1 Test layers and what each must prove

| Layer | Tooling (existing) | Must prove |
|---|---|---|
| Schema/shared validation | Vitest | Zod accepts/rejects the documented cases; numbers use exact decimals |
| Shared components | Vitest + Testing Library | keyboard/focus, error display, disabled states, formatting, no business logic |
| Feature components | Vitest + RTL + MSW | form → payload mapping, error mapping, loading/empty/error states |
| API contract | Backend xUnit + WebApplicationFactory | status codes, envelope, permissions, `409` codes |
| Posting/services | xUnit + test DB | idempotency, atomicity, locking, balance maths |
| Database integrity | xUnit/SQL | RLS, unique constraints, FK restrict, no negative stock |
| End-to-end workflows | manual scripted (or Playwright if approved — not installed) | cross-feature data actually flows |
| Regression | existing suites | farmers, surveys, stores, buyers, suppliers, shareholders unchanged |

**Commands:** `npm run test`, `npm run lint`, `npm run build` (frontend); `dotnet build`, `dotnet test tests/Fpc.Tests` (backend). No new test framework.

### 14.2 Cross-feature scenario catalogue

Each scenario starts in one feature and **proves a dependent feature sees the result**. These are mandatory for the phase that completes the edge.

| ID | Scenario | Steps | Assertions | Phase |
|---|---|---|---|---|
| S-01 | Voucher → stock → sale availability | create F01 draft → submit → approve (F04) → open F12 availability for that commodity/store | produce availability increased by exactly the approved qty | P2/P7 |
| S-02 | Voucher → farmer ledger → withdrawal | approve voucher → view F08 → request withdrawal ≤ available (F10) → pay (F09) | ledger shows credit then debit; available returns to net; running balance continuous | P4 |
| S-03 | Reject leaves no trace of money | submit → reject with reason | no stock row, no ledger row, status `Rejected`, queue count decremented | P2 |
| S-04 | Double approval | approve twice (parallel requests) | one posting, second `409`, stock unchanged after retry | P2 |
| S-05 | Withdraw more than available | two requests that together exceed balance | second blocked with `409` + figures; no hold created | P4 |
| S-06 | PO → partial receipt → stock | F16 PO for 100 → receive 60 (F19) | PO `PartiallyReceived`, stock +60, PO received_qty 60 | P5 |
| S-07 | Receive more than ordered | receive 50 after 60 of 100 | blocked per policy, no stock change | P5 |
| S-08 | Input stock → farmer catalogue | receive inputs → open F20 for that store | availability reflects receipt; hidden when zero | P8 |
| S-09 | Farmer issue atomicity | issue with wallet balance 0 | `409`; stock unchanged; no ledger row | P8 |
| S-10 | Invoice → payable → statement | invoice 45,000 (F25) → pay 10,000 (F26) → statement (F27) | payable 35,000 on F25, F23 and F27 | P6 |
| S-11 | Payment allocation limits | pay 10,000 allocated 12,000 | blocked; no ledger debit | P6 |
| S-12 | Duplicate supplier invoice | record same invoice number twice | second `409`, one ledger credit | P6 |
| S-13 | Reference arithmetic | seed the reference ledger data | invoiced 1,56,564; paid 1,37,814; closing 18,750 everywhere | P6 |
| S-14 | Sales cannot oversell | order qty > available | line blocked/`409`; availability unchanged | P7 |
| S-15 | Cancel releases reservation | submit then cancel | availability restored exactly | P7 |
| S-16 | Snapshot immutability | submit voucher → rename commodity/partner → reprint | document unchanged | P1/P6 |
| S-17 | Tenant isolation | create same code in tenant A and B; query as A | only A visible; direct id of B → `404` | every phase |
| S-18 | Permission denial | call approve as view-only user | `403`; no posting | P2+ |
| S-19 | Idempotent retry | repeat submit/approve/issue with same key | one effect, original response | P2+ |
| S-20 | Regression of existing modules | run farmer/store/buyer/supplier/shareholder suites | all pass; no visual change on shared components | every phase |
| S-21 | Statement period boundary | entries on first/last day of period | included exactly once; opening balance correct | P6 |
| S-22 | Print parity | compare screen totals vs printed document | identical totals, words, numbers | P1+ |

### 14.3 Test data strategy

1. Deterministic seeds per test (no shared mutable fixtures).
2. Two tenants in every integration test.
3. Money cases: 0, 0.01, rounding half-up, large (≥ 1 crore), negative (reversal).
4. Quantity cases: fractional (0.001), quintal→kg, mixed units in one document (if allowed).
5. Status matrix: each transition + each invalid transition.
6. Concurrency: two parallel requests for approve/withdraw/receive using separate connections.
7. Failure injection: make the ledger write fail during approval → assert full rollback.

### 14.4 What testing must **not** be limited to

Submitting a form successfully proves nothing about integration. Every scenario above asserts **a second feature's state**, a database invariant, or a printed artefact. A phase is not test-complete with only form-validation tests.

### 14.5 Release gate

| Gate | Condition |
|---|---|
| R1 | all phase gates for implemented phases recorded |
| R2 | §14.2 scenarios for those phases pass |
| R3 | RLS and permission tests pass for every new endpoint |
| R4 | existing suites pass unchanged |
| R5 | reconciliation (§W7) reports no discrepancy on seeded data |
| R6 | `npm run lint` + `npm run build` + `dotnet build` clean |
| R7 | no unresolved blocking decision in delivered scope |

---

## 15. Unresolved questions and risks

### 15.1 Decisions required before coding (16)

Each blocks at least one phase. A decision is “recorded” only when written down with the chosen option, the date, and who approved it.

| ID | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| **D-01** | Stock model | (a) one ledger + one balance table with `stock_domain` (b) two table pairs + one posting service | **(a)** — audit A-01/A-09; one balance maths implementation | P0 |
| **D-02** | Produce SKU/grade/selling price master | (a) new `sales_product_skus` linked to `Commodity` (b) prices on `Commodity` | **(a)** — commodity is a classification, not a sellable SKU | P7 (blocks F12) |
| **D-03** | F04 stage model | (a) single atomic **issue** (b) `Placed` → `Issued` | **(a)** — document says charged at issue; (b) needs a second stock/money event with no rule | P8 |
| **D-04** | Sales stock timing | (a) reserve on submit, consume on dispatch (b) deduct on submit | **(a)** — prevents double-selling without premature stock-out | P7 |
| **D-05** | Reversal/correction policy | (a) append reversal entries with reason + approver (b) no reversals, corrections by new documents | **(a)** — (b) cannot fix a wrong posting | P2 |
| **D-06** | Buyer credit enforcement | (a) warn + allow (b) block | **(a)** initially — the document only displays the limit | P7 |
| **D-07** | Supplier document numbering + over-receipt | (a) `PO` = order, `PUR-IN` = receipt, over-receipt blocked (b) one number, tolerance allowed | **(a)** — matches the screens | P5 |
| **D-08** | Balance vocabulary | `accountBalance` (posted net), `walletAvailable` (net − holds), `outstanding`; all returned together | **as stated** — audit A-10 / risk R15 | P0/P4 |
| **D-09** | Supplier opening balance | (a) explicit `Opening` ledger entry per FY (b) derived from first invoice | **(a)** — otherwise statements start from an invented number | P6 |
| **D-10** | GST source + rounding | GST % per commodity/product with effective dates; document-level round-off, half-up; line amounts to paise | **as stated** — no tax config exists today | P0/P1 |
| **D-11** | Approver role + segregation of duties | (a) enable `Accountant` with approve/pay + submitter ≠ approver (b) `FpcAdmin` only | **(a)** — but requires permissions + seeding + UI copy | P2 |
| **D-12** | Farmer settlement timing | (a) credit ledger on approval (wallet spendable immediately) (b) separate settlement step | **(a)** — the ledger/withdrawal screens imply spendable balance | P1/P2 |
| **D-13** | Delivery surface for F20–F22 | (a) FPC-counter screens in `fpc-admin` (b) farmer self-service portal | **(a)** — `farmerRoutes` is a stub, not mounted | P8 |
| **D-14** | Statement persistence | (a) snapshot each issued statement (number + frozen rows) (b) live query only | **(a)** — a numbered document must be reproducible | P6 |
| **D-15** | F04 document title/number | (a) “Farmer Issue Receipt” + `ISS-<FY>-<seq>` (b) “Sales Invoice” | **(a)** — it is not a purchase order | P8 |
| **D-16** | “Godown” mapping | (a) existing `Store` with `StoreType.Warehouse` (b) new entity | **(a)** — no second location master exists | P1/P5 |

### 15.2 Open-question index (99 total, not repeated here)

| Source | Count | Where | Blocks |
|---|---|---|---|
| Architecture-level (OQ-01…OQ-10) | 10 | `00` §10 | D-01…D-16 cover the blocking ones |
| Produce Purchase (OQ-11…OQ-21) | 11 | PP §21 | F01–F05 details (payment reference data, rejection reason, units) |
| Buyer Buy Commodity (BQ-01…BQ-18) | 18 | BBC §22 | F12–F14 (SKU, credit, dispatch, document title) |
| Order Stock (OQ-S01…S06 etc.) | ~20 | OSS §26 | F15–F19 (catalogue ownership, batch rules, tolerance) |
| Farmer Order Products (OQ-F20-xx) | ~20 | FOP §26 | F20–F22 (stage, title, balances) |
| Supplier Management (OQ-SD-xx) | ~20 | SD §26 | F23–F27 (invoice source, opening balance, statement period) |

**Rule:** a phase may start only when every question in its scope is either answered or explicitly deferred with a recorded default.

### 15.3 Risk register (consolidated + blueprint findings)

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | No ledger/stock backbone exists; 23 of 27 features depend on it | High | P0 before any screen (D-01) |
| R2 | Permissions deny every role except FpcAdmin/TsfAdmin | High | 3-site seeding + D-11 |
| R3 | “Godown” vs `Store` ambiguity | Medium | D-16 |
| R4 | Unit model mismatch (survey enum vs kg/quintal) | Medium | M2 in P0 |
| R5 | Reference images contradict each other (balances, totals, payment mode) | Medium | treat as OQ; never hardcode sample values |
| R6 | Reference chrome differs from app shell | Medium | reuse `AppLayout`; out of scope |
| R7 | No GST configuration | Medium | M1 + D-10 |
| R8 | Concurrency on stock/payable/wallet | High | locks + idempotency + tests (§9.8) |
| R9 | No SKU/price master for produce | High | D-02 |
| R10 | Outward stock timing undefined | High | D-04 |
| R11 | Buyer credit displayed but not enforceable | Medium | D-06 |
| R12 | Sales order numbering vs “PO” title | Medium | D-02/D-15 document registry |
| R13 | Two lifecycles in Flow 04 | High | D-03 |
| R14 | Farmer sale reuses supplier PO title | High | D-15 |
| R15 | Three different balance figures on farmer screens | High | D-08 single balance API |
| R16 | Second product table temptation in Flow 04 | High | consume `input_products` (I-11) |
| R17 | Wallet arithmetic in reference is wrong by ₹6 | Medium | server-computed only |
| R18 | Two references for one purchase (`PUR-IN` vs `UAI/…`) | High | D-07 + invoice link |
| R19 | Overview/ledger totals disagree | High | one aggregation service + S-13 |
| R20 | Two bank accounts shown for one supplier | Medium | single primary beneficiary source |
| R21 | Landline accepted as mobile | Medium | A-23 fix (separate validation) |
| R22 | Supplier finance screens have no data source | High | P6 before F23 |
| R23 | `PartnerProfileLayout` shared with buyers | Medium | `tabs` prop (§7.3 #26) |
| **BR-1** | The brief lists Redux Persist; it is not installed or used | Low | do not add it (§0.4) |
| **BR-2** | `farmerRoutes` is a stub and not mounted; no farmer UI exists | High | D-13 |
| **BR-3** | `ApiResponse<T>` declared three times, no shared type | Low | add one shared type; do not add a fourth |
| **BR-4** | No E2E framework installed (no Playwright/Cypress); MSW is available for component-level integration | Medium | scripted manual E2E per phase; approve a tool if automation is required |
| **BR-5** | No chart library; `CategorySplitChart` cannot be a charting dependency | Low | CSS/SVG bars (as in `03`) |
| **BR-6** | `StoreInventorySummary` holds aggregates only — it is **not** a stock source | High | never read it for availability; use M5 balances |
| **BR-7** | `Accountant` role seeded with zero permissions | High | D-11; until then approvals are FpcAdmin-only |
| **BR-8** | `demoValidationSlice` intentionally suppresses blocking validation in demo mode | Medium | must never be used to “pass” a phase gate; test with enforcement on |
| **BR-9** | Reconciliation and statements are read models that do not exist | Medium | P6/P9 |
| **BR-10** | One stock table serves units as different as kg and litres/packs | Medium | unit + base-unit columns; approval of D-01 |

### 15.4 Discrepancies found while preparing this blueprint

Reported rather than silently resolved, per the brief.

| # | Discrepancy | Evidence | Resolution in this document |
|---|---|---|---|
| X-01 | Brief says “Redux Persist” is part of the stack; it is absent | `package.json`, no `redux-persist` import | documented in §0.4; no persistence added |
| X-02 | Farmer role exists (layout + stub routing) but is not mounted in the router | `src/app/router/index.tsx` mounts only `tsfAdminRoutes`, `fpcAdminRoutes` | D-13; F20–F22 planned for `fpc-admin` |
| X-03 | `ApiResponse<T>` is declared in three feature API files; no shared type | `authApi.ts`, `fpcApi.ts`, `fpcInvitationApi.ts` | §8.8: add one shared type, do not duplicate |
| X-04 | `PartnerProfileLayout` hard-codes four tabs, yet F23–F27 need more | `PartnerProfileLayout.tsx` type `ProfileTab` | `tabs` prop (§7.3 #26) |
| X-05 | Frontend has no chart dependency, but F24 shows a category split | `package.json` | CSS/SVG chart (§7.3 #29) |
| X-06 | `CommonPartnerInputDto.MobileNumber` accepts 10–16 chars, contradicting the 10-digit UI rule | backend DTO | A-23/B-10 remains **open** (code change, not applied) |
| X-07 | `Table` already supports `footer`; earlier audit text implied a missing feature | `Table.tsx` props | corrected in `01`/`03`; no extension needed |
| X-08 | No `mui`/`antd`/charting/E2E dependencies; brief’s stack list is otherwise accurate | `package.json` | no new dependencies proposed |
| X-09 | `useFpcLetterhead` lives in `features/fpc/hooks`, not `shared/` | file location | shared `DocumentLetterhead` wraps it; no move required |
| X-10 | `StoreInventorySummary` (existing) is aggregates only, but looks like stock | `StoreEntities.cs` | flagged BR-6; M5 is the only stock source |

---

## 16. Final implementation readiness assessment

### 16.1 Readiness by flow

| Flow | Documentation | Architecture | Decisions | Code | Verdict |
|---|---|---|---|---|---|
| 01 Produce Purchase (F01–F11) | complete | consistent | 5 open (D-01, D-10, D-12, D-11, D-16) | none | **blocked on P0 + decisions** |
| 02 Buyer Buy Commodity (F12–F14) | complete | consistent | 3 open (D-02, D-04, D-06) | none | **blocked on F05 + D-02** |
| 03 Order Stock (F15–F19) | complete | consistent | 3 open (D-07, D-16, catalogue ownership) | supplier master only | **blocked on P0 + D-07** |
| 04 Farmer Order Products (F20–F22) | complete | consistent | 4 open (D-03, D-08, D-13, D-15) | none | **blocked on F19 + F05** |
| 05 Supplier Management (F23–F27) | complete | consistent | 3 open (D-09, D-14, invoice source) | profile/bank/docs exist | **blocked on F19 + ledger** |

### 16.2 What can start immediately (no decision needed)

| Work | Why it is safe now |
|---|---|
| M1 money/GST/rounding/words engine | pure logic, no schema dependency |
| M2 unit converter | pure logic |
| Shared UI backlog items 1–13 | additive components, no feature coupling |
| `src/shared/validation/` builders | additive |
| Tag types + shared `ApiResponse<T>` type | additive |
| F06 farmer overview | read-only over existing masters |
| Reconciliation query shapes (as tests) | read-only |

**Cannot start:** any transactional screen (needs at least D-01/D-08/D-10 and P0), any posting path (needs M5/M6/M8).

### 16.3 Conditions for implementation approval

1. Decisions **D-01, D-08, D-10, D-16** recorded (P0 gate).
2. D-11 recorded before F04 is built (approval role), D-12 before F02's settlement block.
3. D-02 before F12, D-04 before F13, D-06 before credit logic.
4. D-07 before F16, D-09/D-14 before F25/F27.
5. D-03, D-13, D-15 before F21.
6. Agreement that this blueprint is the integration authority and the feature plans remain the detail authority.

### 16.4 Sign-off checklist

- [ ] Blueprint accepted as the integration reference.
- [ ] Decision record created with D-01…D-16 outcomes.
- [ ] P0 scope approved (engines + shared components).
- [ ] Permission naming convention approved (`<module>.<resource>:<action>`).
- [ ] Role model decision (Accountant / SoD) approved.
- [ ] Farmer delivery surface (counter vs portal) approved.
- [ ] Test-tooling decision (manual E2E vs add an E2E framework) approved.
- [ ] Existing UI preservation acknowledged (no restyling of current screens).

### 16.5 Final counts

| Metric | Value |
|---|---|
| Features covered | **27 / 27** (F01–F27) |
| Flows covered | **5** |
| Screens mapped | **26** |
| Feature plans referenced | **5** (plus 5 checklists) |
| Architecture/audit documents referenced | **5** (`00`–`04`) |
| Shared engines specified | **8** (M1–M8) |
| End-to-end workflows documented | **7** (W1–W7) |
| Integration edges documented | **22** (E-01…E-22) + 20 data-asset contracts |
| Explicit non-relationships recorded | **9** |
| Reusable components specified with full contract | **30** |
| New shared builds | **17** (items 1–17) |
| Database tables specified | **24 new** (contract in §10.2) + **9 existing reused** (`farmers`, `commodities`, `stores`, `business_partners`, `suppliers`, `buyers`, `farmer_bank_accounts`, `business_partner_bank_accounts`, `approval_history`) |
| Endpoints catalogued | **51** rows in §8.4 (proposed unless marked existing) |
| Implementation phases | **10** (P0–P9) with 8 gates |
| Test scenarios | **22** (S-01…S-22) |
| Blocking decisions | **16** (D-01…D-16) |
| Open questions referenced | **99** (indexed, not repeated) |
| Risks consolidated | **23** existing (R1–R23) + **10** blueprint findings (BR-1…BR-10) |
| Documentation discrepancies reported | **10** (X-01…X-10) |
| Source code / DB / migrations / packages changed | **0** |

---

## Appendix A — Verification log

Every claim in this blueprint about existing code was checked with a command in this session. Nothing was asserted from memory.

| Check | Command / method | Result |
|---|---|---|
| Documents read | `wc -l` on all 12 existing docs | 7,321 lines total; all 15 files present (5 architecture/audit + 5 plans + 5 checklists) |
| Frontend dependencies | `package.json` inspection | React 19.3.1, RTK 2.14, RHF 7.91, Zod 4.6, router 7.18, Tailwind 4.3, Vitest 5.1, MSW 3.0.8; **no redux-persist, no chart/E2E library** |
| Backend dependencies | `.csproj` inspection | `net10.0`, Npgsql EF Core, Hangfire.PostgreSql, xunit test project |
| Controllers | `ls Fpc.Api/Controllers/V1` | 17 controllers; no purchase/sales/inventory/ledger controller exists |
| Domain entities | `ls Fpc.Domain/Entities` | 30 files; no transaction/stock/ledger entity exists |
| Application features | `ls Fpc.Application/Features` | 15 areas; no Procurement/Sales/Inventory/Finance area |
| Services | `ls Fpc.Infrastructure/Features` | 7 areas (Auth, BusinessPartners, Farmers, FarmerSurveys, Fpcs, Shareholders, Stores) |
| Permissions | read `Permissions.cs` | 13 groups; `IsAllowedRole` = FpcAdmin/TsfAdmin only |
| Tag types | read `src/app/api/tagTypes.ts` | `Voucher`, `Stock`, `BusinessPartner`, `Buyer`, `Supplier` present; PO/sales/ledger tags absent |
| Router | read `src/app/router/index.tsx` | mounts `tsfAdminRoutes` + `fpcAdminRoutes` only; `farmerRoutes` unused |
| Navigation | read `navigation.config.ts` | FpcAdmin groups: Organization, Members & Community, Business Operations |
| Shared components | `ls src/shared/components` | 30 primitives; `Table.tsx` props include `footer` |
| Profile layout | read `PartnerProfileLayout.tsx` | tabs hard-coded `overview | details | transactions | documents` |
| `ApiResponse<T>` | `grep interface ApiResponse` | 3 declarations (auth, fpc, onboarding); `PagedResult<T>` shared |
| Print shell | `grep PrintPortal`, `ls src/styles` | `PrintPortal` used by 4 documents; `print.css`, `print-document.css` exist |
| Cited file paths | script extracted 42 path-like tokens from this document | **18 full paths exist**; 5 are the sibling `00`–`04` documents; the remaining 19 are **proposed** files or shorthand basenames (all shorthand basenames resolve to exactly one existing file) |
| Repo state | `git status` both repos | frontend: only `?? docs/implementation-plans/`; backend: clean apart from pre-existing `docs/db-cleanup/`; **no source file touched** |

**Not verified / cannot be verified without implementation:** runtime behaviour, actual SQL plans, performance, browser rendering, and every `proposed` API/table/component.

## Appendix B — Document map and maintenance rules

| Document | Role | Changes when |
|---|---|---|
| `Feature Documentation.docx` | requirements | never (source) |
| **`05` (this file)** | **integration authority** | a decision is recorded, a phase completes, a discrepancy is found |
| `00` | overall architecture, feature IDs, risks | a new flow/feature is added |
| `01` | reusable form/component analysis | component registry changes |
| `02` | cross-feature audit + findings | a new inconsistency is found/fixed |
| `03` | component matrix + build backlog | a component is built or rejected |
| `04` | audit report, coverage, readiness | audit re-run |
| `features/<flow>/...-plan.md` | feature detail (screens, fields, rules, AC) | the feature is implemented or its requirements change |
| `features/<flow>/...-checklist.md` | definition of done | progress during implementation |

**Maintenance rules**
1. Decisions are recorded in §15.1 (status + chosen option + date), then referenced from the phase that needed them.
2. A phase completion updates its checklist and adds one line to §16.1 readiness.
3. Discovered conflicts follow §13.3 and are added to §15.4 (documentation discrepancies) or §15.3 (risks).
4. Never delete a requirement or a finding; mark it superseded with a reference.
5. Do not fork this document per flow — keep one integration authority.

## Appendix C — Glossary

| Term | Meaning |
|---|---|
| **Draft / Submitted / Approved / Rejected** | procurement approval lifecycle (`ApprovalStatus`) |
| **Pending Delivery / PartiallyReceived / Received / Cancelled** | supplier PO lifecycle, derived from receipts |
| **Issued** | farmer purchase completed (stock out, money taken/charged) |
| **Reservation** | a claim on stock that is not yet a movement |
| **Hold** | a claim on a farmer balance that reduces `availableToWithdraw` |
| **Posting** | writing stock/ledger rows inside the document's transaction |
| **Snapshot** | value copy on a document so later master edits cannot rewrite history |
| **Payable** | what the FPC owes a supplier (credit-positive ledger) |
| **Receivable** | what a buyer owes the FPC (out of scope in this programme) |
| **Godown** | the document's word for a storage location; mapped to `Store` (D-16) |
| **M1–M8** | shared engines: money, units, documents, approval+posting, stock, party ledger, wallet, numbering |
| **P0–P9** | implementation phases |
| **G0–G7** | phase gates |
| **W1–W7** | end-to-end workflows |
| **S-01…S-22** | cross-feature test scenarios |
| **D-01…D-16** | blocking decisions |
| **X-01…X-10** | documentation/code discrepancies reported here |

## Appendix D — Change log

| Version | Date | Change |
|---|---|---|
| v1 | 2026-12-14 | Initial master blueprint: architecture overview and invariants (§1), 27-feature inventory (§2), integration matrix and non-relationships (§3), dependency graph and critical path (§4), seven workflows (§5), ownership contracts (§6), component contracts (§7), frontend and backend integration contracts (§8–§9), database and transaction strategy (§10), security (§11), ten-phase roadmap (§12), implementation instructions (§13), test strategy with 22 scenarios (§14), 16 decisions + risks + 10 reported discrepancies (§15), readiness and counts (§16). Documentation only; no source, schema, migration or package changed. |

---

**End of blueprint.** Implementation must not begin until the decision record (§15.1) is signed off and the P0 gate is approved.
