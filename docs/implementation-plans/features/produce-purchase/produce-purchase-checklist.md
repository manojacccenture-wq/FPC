# Produce Purchase — Implementation Checklist (Feature 1)

Tracks F01–F11. Execute top to bottom; do not start a later group while an earlier gate is open.
`[ ]` not started · `[~]` in progress / implemented but not fully verified · `[x]` done. Mark a task done only when its verification has been run.

> **Audit status (2026-12-15):** This checklist was corrected against the post-implementation audit in `produce-purchase-post-implementation-audit.md`.
> - Frontend production build currently **fails** (10 TypeScript errors).
> - No Produce Purchase E2E tests were executed or found; prior “live E2E verified” claims were removed.
> - Backend solution builds and the EF migration is consistent/applied locally, but audit history, idempotency, verified-bank checks, and several workflow/screen requirements remain incomplete.
> - `[x]` below means verified by build/test or direct code inspection as noted; `[~]` means code exists but is partial or not runtime-verified.

**Gate G0 — Business Decisions Resolved.** **BUSINESS DECISIONS CLEARED** — All 21 open questions (`OQ-01`–`OQ-21`) are answered in `21 Question Answer.md` and incorporated into `produce-purchase-implementation-plan.md` §25. Remaining implementation preconditions below (`[ ]`) must still be confirmed before starting code changes.

---

## 0. Decisions & preconditions

- [x] OQ-01 payment method authority answered (`Farmer Wallet`, `Cash`, `Bank Transfer`)
- [x] OQ-02 bank-transfer/cash separate settlement + mandatory proof answered
- [x] OQ-03 farmer eligibility predicate (`RegistrationStatus = Approved && IsActive = true`) agreed
- [x] OQ-04 approval-only workflow (no GRN / Pending Delivery) agreed
- [x] OQ-05 GST from `commodity_tax_configs` + `0%` flagged fallback + line-level rounding agreed
- [x] OQ-06 approval role agreed (`FpcAdmin` only; `TsfAdmin` read-only; `Accountant` blocked)
- [x] OQ-07 rejection reason mandatory (5–500 chars)
- [x] OQ-08 supported units (`kg`, `qtl`; `1 qtl = 100 kg`) + mixed-unit policy
- [x] OQ-09 godown = `Store(Warehouse)` confirmed; `StoreCode` = Godown Code
- [x] OQ-10 settlement vs approval relationship confirmed
- [x] OQ-11–OQ-21 answered (`PUR-RCP-<FY>-<seq>`, 3-stage UI, no submission notes, `Settle now`, `New Purchase` shortcut, negative-stock constraint)
- [x] Confirm no production data migration is needed for the new tables *(postponed; local dev only)*
- [x] Confirm scope: 10 screens, `FpcAdmin` role, existing app shell preserved (`OQ-20`)

---

## 1. Reusable components (frontend, shared)

- [x] `MoneyValue` + `src/shared/utils/money.ts` (`formatIndianCurrency`, `roundMoney`) + unit tests
- [x] `StatusBadge` with one status→variant map (Draft/Submitted/Approved/Rejected/OnHold/Pending Settlement/Settled/Paid/Completed)
- [x] `PageHeader` (label, title, description, actions slot)
- [x] `TabNav` (accessible `role="tablist"`)
- [~] `StageStepper` (completed/active/upcoming pills) *(implemented via feature-local `ProcurementStepTabs`, not shared)*
- [~] `FilterPills` (single-select status group) *(implemented inline in `ProcurementApprovalsPage`)*
- [x] `SegmentedChoice` (payment method / options)
- [x] `StatCard` + `StatCardGrid`
- [ ] `EntitySelect` wrapping `Select` + `useInfiniteSelectOptions` (search, load-more, retry, error) + test
- [~] `QuantityUnitField` + `src/shared/utils/units.ts` (unit catalogue, `toBaseQuantity`) + test *(utils created; component & tests pending)*
- [ ] `DynamicRowTable` (add/edit/remove, min-one-row, row errors, keyboard) + test
- [ ] `CurrencyInput`
- [x] `AmountInWords` (renders API string only) *(component exists and is exported; backend words helper tests passed)*
- [ ] `DocumentPreviewModal` (print/download shell, focus trap)
- [ ] `DocumentLetterhead` (wraps `useFpcLetterhead`)
- [ ] `BankAccountSummary`
- [~] Export all new components from `src/shared/components/index.ts` *(7 new primitives exported; other planned components do not exist)*
- [ ] Extend `Table` with `dense`, `footerRows`, `stickyHeader` (defaults unchanged) + regression on Farmers/Stores tables
- [ ] Extend `Select` with `optionHint` (defaults unchanged)
- [ ] Extend `Input` with `prefix`/`suffix` (defaults unchanged)
- [ ] Extend `Modal` with `stickyFooter` (defaults unchanged)
- [ ] Add shared validation primitives (`gstinSchema`, `mobileSchema`, `landlineSchema`, `ifscSchema`, `pinCodeSchema`, `positiveQuantitySchema`, `positiveRateSchema`, `moneyAmountSchema`) without altering existing exports

---

## 2. Database

- [x] Domain enums: `PaymentMethod`, `InventoryMovementType`, `LedgerEntryType`, `WithdrawalPaymentStatus`
- [x] Entities: `PurchaseVoucher`, `PurchaseVoucherLine`
- [x] Entities: `InventoryStockLedger`, `InventoryStockBalance`
- [x] Entities: `PartyLedgerEntry` (`party_ledger_entries` keyed by `party_type` + `party_id`), `FarmerWalletHold`, `WithdrawalRequest`, `PurchaseSettlement` (Cash / Bank Transfer)
- [x] `FpcDocumentSequence` for `PUR-RCP` numbering
- [~] EF configurations: table names, `numeric(18,2/3/4)` precision, max lengths, indexes, FKs (Restrict/Cascade as planned) *(UnitRate is `numeric(18,2)`, not the planned 4-decimal rate precision)*
- [x] Unique constraints: `(fpc_id, voucher_number)`, `(fpc_id, document_type)`, `(fpc_id, store_id, commodity_id, unit)`, `(reference_type, reference_id, commodity_id, store_id, movement_type)`, `(reference_type, reference_id, entry_type)`, `(fpc_id, request_number)`
- [x] Check constraints: `quantity > 0`, `unit_rate > 0`, `on_hand_quantity >= 0` (or per OQ-18)
- [x] Add `DbSet`s to `IFpcDbContext` and `FpcDbContext`
- [x] Migration `AddProduceProcurementAndFarmerFinance`
- [x] RLS enable + force + `fpc_tenant_isolation_policy` on every new tenant table (copy stores migration pattern) *(9 tenant tables; global `commodity_tax_configs` has no tenant key/RLS)*
- [x] Migration `Down()` reverses tables + policies
- [~] Verify migration applies on a clean local database *(local `fpc_management_dev` migration history lists the migration as applied; a clean-DB apply was not run)*
- [ ] Verify RLS blocks cross-tenant selects as an FPC-scoped DB role

---

## 3. Backend — shared engines

- [x] `AmountInWords` (Indian numbering: thousand/lakh/crore; ≤ ₹1 crore covered by tests; paise handling) *(helper tests passed)*
- [~] `IPartyLedgerService` + `PartyLedgerService`: `PostCreditAsync`, `PostDebitAsync`, `GetBalanceAsync`, `GetAvailableAsync` (posted − active holds), running balance under per-farmer lock *(implemented; integration/concurrency tests pending)*
- [~] `IStockPostingService` + `StockPostingService`: inward/outward/reverse, balance upsert, `GetAvailableAsync` *(implemented; integration tests pending)*
- [~] `IFarmerEligibilityPolicy` + implementation (single predicate reused by picker, submit, approve) *(used by picker/draft/submit; not re-checked in approve)*
- [x] Unit conversion helper (quintal → 100 kg) server-side *(helper tests passed)*
- [ ] Idempotency helper over `IdempotencyRecord` for submit/approve/reject/withdraw
- [~] Unit tests: ledger running balance, available formula, idempotent replay, words conversion *(`ProcurementFoundationTests` passed 12 tests with security audit; ledger/stock service tests pending)*

---

## 4. Backend — procurement service

- [~] DTOs: list/detail/line/draft/submit/approve/reject/document/summary *(present; no dedicated summary/audit contracts; receipt extension fields pending)*
- [~] `SaveDraft` — validate + upsert lines + recompute totals (no status change) *(implemented; does not validate commodity PRODUCE/active or precision limits)*
- [~] `Submit` — allocate `PUR-RCP-<FY>-<seq>` in transaction, snapshot farmer/line data, `Status = Submitted`, `ApprovalHistory` *(number/status/snapshot implemented; `ApprovalHistory`/audit/idempotency missing)*
- [~] `GetList` — filters (All/Pending/Approved/Rejected), search by voucher/farmer, paging, sorting *(filters/search/paging present; sorting not verified)*
- [~] `GetDetail` — voucher + lines + farmer + godown + audit fields *(core detail present; audit fields/history absent)*
- [~] `Approve` — row-locked transaction: assert Submitted → stock postings per line → wallet credit when method = wallet → `Approved` → approval + audit; exactly once *(stock/wallet/status implemented; no explicit row lock, no eligibility re-check, no audit/idempotency)*
- [~] `Reject` — assert Submitted → `Rejected` + reason + decider; no stock/ledger *(implemented; no audit/idempotency)*
- [~] `BuildDocument` — snapshot + letterhead + totals + amount in words (never live master data) *(DTO snapshot + words present; receipt letterhead/layout from receipt plan not implemented)*
- [x] Totals reconciliation guard (client-supplied totals must match server computation) *(client does not send totals; server recomputes authoritatively)*
- [ ] Unit tests: submit leaves stock/ledger untouched; approve posts once; reject posts nothing; rollback on injected failure
- [ ] Concurrency tests: double approve, duplicate idempotency key

---

## 5. Backend — farmer finance service

- [~] `GetTransactions` (approved only; settlement separate) + `GetMonthlySeries` (excludes rejected) *(no dedicated API; frontend uses voucher list and filters client-side)*
- [x] `GetBalances` (opening, posted closing, available, wallet summary) — single formula *(endpoint + shared available balance formula present)*
- [~] `GetLedger` (from/to, oldest first, opening + closing) *(endpoint exists; full filter/opening behavior not live-verified)*
- [~] `GetWithdrawals` (approval and payment as independent fields) *(implemented; DTO exposes approval/payment statuses)*
- [~] `CreateWithdrawal` — validate amount > 0, ≤ available, verified account owned by farmer; create hold + request (idempotent) *(amount/available/ownership/hold implemented; verified-account check and idempotency missing)*
- [~] Withdrawal transitions (`approve`, `reject`, `mark-paid`) per OQ-10/OQ-15 *(implemented; audit history/idempotency missing)*
- [~] `GetBankAccounts` — read-only, verified flag, masked *(masked read-only present; verified flag missing)*
- [ ] Unit tests: hold vs debit, concurrent over-withdrawal blocked
- [x] No writes to farmer registration or bank-account records from this module

---

## 6. API layer

- [x] `ProcurementController` endpoints 1–12 with `[RequirePermission]` per action
- [x] `FarmerFinanceController` endpoints 13–20 *(including read-only masked `bank-accounts` endpoint)*
- [x] Register services in `ServiceCollectionExtensions` next to `IStoreService`
- [x] New `Permissions` constants (`procurement:*`, `farmer_finance:*`)
- [x] Grant new permissions to `FpcAdmin` in `DbInitializer.GetCanonicalSystemRoles`
- [~] Add read-only permissions to `TsfAdmin` lists in `AuthHelpers.ResolveActiveAccess` and `AuthService.Workflows.cs` *(seeded in `DbInitializer.cs`; hardcoded Auth helper lists still omit new read permissions)*
- [~] Verify role synchronisation updates existing `FpcAdmin` role JSON on startup *(startup calls `SeedSystemRolesAsync`; live DB role JSON not verified)*
- [~] Confirm `ApiResponse`/`PagedResult` envelopes and `ProblemDetails` errors with `errors` keyed by property path *(controllers use `ApiResponse`/`PagedResult`; live verification pending)*
- [ ] Verify 403 for a role without the permission; 404 for cross-tenant ids

---

## 7. Frontend — feature modules

### 7.1 Types, endpoints, API slices
- [x] `procurement.types.ts` (voucher, line, document, summary)
- [x] `procurement.endpoints.ts` + export from `endpoints/index.ts`
- [~] `procurementApi.ts` (queries + mutations, tags `Voucher`, `Stock`) *(exists; no idempotency headers; tag/invalidation matrix incomplete)*
- [~] `farmerFinance.types.ts`, `farmerFinance.endpoints.ts`, `farmerFinanceApi.ts` (tags `Voucher`, `Stock`, `FarmerLedger`, `Withdrawal`) *(consolidated into procurement files; no separate `FarmerLedger`/`Withdrawal` tag types)*
- [ ] Add `FarmerLedger`, `Withdrawal` to `tagTypes.ts`
- [ ] Invalidation matrix implemented (submit/approve/reject/withdraw)

### 7.2 Schemas & hooks
- [ ] `producePurchase.schema.ts` (entry + submit) with line-level paths
- [ ] `withdrawal.schema.ts`
- [ ] `useProducePurchaseForm` (useFpcForm + useFieldArray + derived totals)
- [ ] `usePurchaseLines` (add/edit/remove, min-one-row, duplicate policy)
- [ ] `usePurchaseDraft` (hydrate + debounced save on navigation)
- [ ] `usePurchaseApprovalActions` (approve/reject + errors)
- [ ] `useLedgerFilters` (from/to/single-day/reset)
- [ ] `useWithdrawalForm` (amount presets, available check, verified account)

### 7.3 Screens
- [~] Entry page: contextual tabs, header actions, stage pills, purchase details, line items, payment method, totals *(code exists; build fails; draft not saved on Review; prior “live E2E verified” claim unsupported)*
- [~] Line editor: product/qty/unit/rate/godown edit, conversion hint, row errors *(code exists; build fails; commodity picker not filtered to PRODUCE)*
- [~] Review page: 3 summary cards, breakdown, payment info, approval notice, edit/confirm *(inline step only; refresh loses data; build fails)*
- [~] Receipt page/modal: document component, download, print, close *(inline step 3 + Approvals modal using `PrintPortal`; 4-column receipt plan not approved/implemented; build fails)*
- [~] Approval page: tabs, filters, queue table, details card, action bar, banners *(code exists; `Settle now` only on details; build fails; no E2E)*
- [~] Farmer overview: identity card + 3 accent cards + profile/A4 actions *(tab inside consolidated `FarmerFinancePage`, no dedicated route/screen; build fails)*
- [~] Transactions: KPI cards, monthly procurement summary, settlement progress, transactions table *(consolidated tab; `pageSize:100` client filtering; no `Settle now` on progress card; build fails)*
- [~] Ledger: opening/closing balance cards, From/To, reset, running balance table *(consolidated tab; build fails; no live verification)*
- [~] Withdrawals: requests table + Approve/Reject/Mark Paid *(consolidated tab; build fails; verified account missing)*
- [~] New withdrawal: available balance notice, amount + presets, bank account select, NO Payment Mode (`OQ-15`) *(modal in consolidated page; no verified-account filtering; build fails)*
- [~] Bank accounts: read-only masked table, use for withdrawal *(consolidated tab; verified flag missing; build fails)*

### 7.4 Wiring
- [ ] 10 routes added to `src/roles/fpc-admin/routing/index.tsx` with `RoleGuard(['FpcAdmin'])` *(only 3 procurement/finance routes exist; no review/receipt/separate finance routes)*
- [~] Sidebar entries for `Purchase from farmer` and `Purchase approvals` *(only one `Produce Purchases` nav entry exists)*
- [ ] Farmer record links into the finance tabs
- [ ] Route collisions checked against existing `farmers/:id` routes
- [ ] `GlobalLoadingOverlay` only for blocking submits; table-level skeletons elsewhere
- [~] Empty/error/loading/success states for every card and table *(some states present; not comprehensive/verified)*
- [ ] Responsive verification at 1280/1024/768 px

---

## 8. Validation

- [~] Farmer required/eligible (server-enforced) *(picker/draft/submit enforce; approve does not re-check)*
- [~] Purchase date required, no future beyond policy, in open FY *(implemented with hardcoded UTC/Indian FY, not FPC-specific FY config)*
- [~] ≥ 1 line; each line product/quantity/unit/rate/godown validated *(line/store/qty/rate validated; commodity item kind/active not validated)*
- [~] Quantity > 0 (≤ 3 dp), rate > 0 (≤ 4 dp) *(positivity enforced; decimal-place limits and 4-dp rate not implemented)*
- [x] Quintal/kg conversion displayed and stored *(backend helper tests passed; code inspection confirms original + normalized fields)*
- [~] Payment method required; conditional field per OQ-02 *(method validated; settlement fields validated at settle; verified bank account missing)*
- [x] Grand total server recomputation matches client payload *(server recomputes; client does not supply totals)*
- [x] Amount in words equals grand total *(server maps from grand total via `AmountInWords`; helper tests passed)*
- [~] Rejection reason rule per OQ-07 *(frontend min-5/max-500 and backend 5–500 implemented; no live UI test)*
- [~] Withdrawal amount > 0 and ≤ available *(backend enforces; frontend client-side validation limited)*
- [~] Withdrawal account verified and owned by the farmer *(ownership enforced; verified status missing)*
- [ ] Field-level errors mapped from RFC 7807 (`Lines[0].Quantity` style)
- [ ] Validation messages reviewed for wording consistency with existing screens

---

## 9. Testing

### 9.1 Frontend
- [ ] Unit: money formatting, unit conversion, entry schema, withdrawal schema *(money/unit existing tests pass; no procurement schemas)*
- [ ] Component: `DynamicRowTable`, `QuantityUnitField`, `SegmentedChoice`, `StatusBadge`, `EntitySelect`
- [ ] Integration (MSW): entry → review → submit; approve; reject; over-balance withdrawal; verified-only account
- [ ] Receipt document: totals, words, line arithmetic consistent with the voucher

### 9.2 Backend
- [ ] Totals/document arithmetic unit tests
- [ ] Approve posts stock + ledger exactly once (integration, real DB)
- [ ] Reject posts nothing
- [ ] Submitted voucher leaves stock/ledger empty
- [ ] Rollback test: failure mid-posting leaves no stock row and no ledger row
- [ ] Withdrawal hold/debit/available-balance tests
- [ ] Concurrency: parallel approve, parallel withdraw, duplicate idempotency key

### 9.3 Commands
- [~] `npm run test` — **executed 2026-12-15: FAILED** (2 unrelated onboarding tests failed; 190 passed; no procurement tests)
- [~] `npm run lint` — **executed 2026-12-15: FAILED** (3 errors in `useInfiniteSelectOptions.ts`, 10 warnings)
- [~] `npm run build` — **executed 2026-12-15: FAILED** (10 TypeScript errors; `vite build` did not run)
- [x] `dotnet build` (backend solution) — **executed: PASSED** (0 errors, 1 warning)
- [~] `dotnet test tests/Fpc.Tests` — **targeted filter executed: 12 passed**; full suite not run

---

## 10. Security

- [~] RLS policy present on every new table (verified by query as tenant role) *(present on 9 tenant tables in migration; live query not run; `commodity_tax_configs` global)*
- [ ] Cross-tenant voucher id returns 404, never data
- [ ] Cross-tenant farmer/withdrawal/ledger ids rejected
- [~] `TsfAdmin` cannot submit/approve/reject/withdraw (403) *(backend permission wiring suggests yes; not live-tested; read-only UI/routes incomplete)*
- [~] Approval requires `procurement:approve` (403 otherwise) *(controller attribute + handler inspected; not live-tested)*
- [~] Bank account data masked in every response; no full account number in logs *(masked DTOs confirmed; log/PII audit not run)*
- [ ] Audit rows written for submit/approve/reject/withdrawal transitions
- [ ] Idempotency keys stored and enforced on all money/stock mutations
- [ ] No PII or account numbers in error messages or telemetry
- [~] Print/download endpoints require the same permissions as their screens *(no dedicated print/download endpoint; client-side print uses loaded voucher)*

---

## 11. Regression (existing features must be untouched)

- [ ] Farmers directory list/filters/pagination
- [ ] Farmer wizard steps + draft persistence
- [ ] Farmer registration A4 document/print
- [ ] Baseline surveys list + wizard
- [ ] Stores list/dashboard/details (after `Table` extension)
- [ ] Buyers/Suppliers list/form/profile, masked mobile/bank reveal, documents
- [ ] Shareholders list/wizard/receipt/certificate
- [ ] Login, tenant switch, navigation rendering
- [ ] Mobile/tablet layout of the shell

---

## 12. Deployment verification

- [~] Migration applied in the target environment (idempotent SQL artifact regenerated if the team keeps one) *(local dev DB migration history lists it; target environment not verified)*
- [ ] RLS policies verified in the target database
- [ ] `FpcAdmin` role JSON contains the new permissions after startup
- [ ] Smoke: create draft → submit → approve → stock row + ledger row exist and match
- [ ] Smoke: reject path leaves stock/ledger empty
- [ ] Smoke: withdrawal hold then completion updates available balance
- [ ] Smoke: receipt print and download on the deployed build
- [ ] Logs free of unhandled exceptions during the smoke run
- [ ] Feature flag (if used) documented and off by default for other tenants

---

## 13. Documentation

- [ ] Update `produce-purchase-implementation-plan.md` with any decision taken during build (OQ answers)
- [ ] Record actual table/column names if they deviate from this plan
- [ ] Note any shared component extension and its first existing consumer verified
- [ ] Add the feature to the project's feature-progress record with status `Implemented` → `Testing completed` → `Completed`
- [x] Post-implementation audit report created at `docs/implementation-plans/features/produce-purchase/produce-purchase-post-implementation-audit.md` *(2026-12-15; no code/DB changes)*
