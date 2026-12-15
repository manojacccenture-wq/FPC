# 06 — Five-Feature Analysis & Dependency Report (FPC Platform)

**Status:** Analysis & Planning Only — **No source code, API, schema, migration, or database was modified.**  
**Scope:** Features 1–5 (`Produce Purchase`, `Order Stock from Supplier`, `Farmer Order Products`, `Supplier Details`, `Buyer Buy Commodity`)  
**Repositories Verified:**  
- Frontend: `D:\Manoj_Space\projects\FPC` (React 19, TypeScript, Redux Toolkit, RTK Query `baseApi`, React Hook Form, Zod, Tailwind CSS, `createBrowserRouter`)  
- Backend: `D:\Manoj_Space\projects\FPC Backend` (ASP.NET Core `.NET 10`, EF Core + Npgsql PostgreSQL, RLS `fpc_tenant_isolation_policy`)  
**Exclusions:** `D:\Manoj_Space\projects\FPC\docs\handover` was strictly excluded.

---

## 1. The Five Features & Business Direction

| # | Feature | Folder | Direction | Primary Counterparty | Stock Impact |
|---|---|---|---|---|---|
| 1 | **Produce Purchase** (Flow 01) | `features/produce-purchase/` | Farmer → FPC (Inward) | Registered Farmer (`Approved` + `IsActive`) | **+Stock** (`Produce`) in `Store(Warehouse)` on approval |
| 2 | **Order Stock from Supplier** (Flow 03) | `features/order-stock-from-supplier/` | Supplier → FPC (Inward) | `Supplier` (`BusinessPartner`) | **+Stock** (`Input`) in `Store` on Goods Receipt |
| 3 | **Farmer Order Products** (Flow 04) | `features/farmer-order-products/` | FPC → Farmer (Outward) | Registered Farmer | **-Stock** (`Input`) from `Store` (blocks negative stock) |
| 4 | **Supplier Details** (Flow 05) | `features/supplier-details/` | Master + Profile + Ledger | `Supplier` (`BusinessPartner`) | None (master & payable/ledger view) |
| 5 | **Buyer Buy Commodity** (Flow 02) | `features/buyer-buy-commodity/` | FPC → Buyer (Outward) | `Buyer` (`BusinessPartner`) | **-Stock** (`Produce`) from `Store(Warehouse)` (blocks negative stock) |

---

## 2. Existing Shared Foundations (Verified in Repositories)

- **Business Partner Master (Already Implemented):** `BusinessPartner`, `BusinessPartnerRole` (`BUYER`/`SUPPLIER`), `Buyer`, `Supplier`, `BusinessPartnerBankAccount`, `BusinessPartnerDocument`, `FpcPartnerSequence` (`BP-001`, `BUY-001`, `SUP-001`). **Rule:** Never create duplicate supplier/buyer tables.
- **Store / Godown Master (Already Implemented):** `Store` (`StoreType = Warehouse` is used as Godown; `StoreCode` is Godown Code per `OQ-09`). `StoreMonthlySale` and `StoreInventorySummary` exist as summary placeholders.
- **Farmer & Identity Master (Already Implemented):** `Farmer`, `FpcPerson`, `FarmerBankAccount` (encrypted PII + blind index + verified flag), `FpcFarmerSequence`.
- **Commodity Master (Already Implemented):** `Commodity`, `Sector`, `BusinessActivity` (`ItemKind` distinguishes produce vs input supply).
- **Cross-Cutting Platform (Already Implemented):** `BaseEntity`, `IMustHaveTenant`, `IAuditableEntity`, `ISoftDeletableAudit`, `IApprovableEntity`, `ApprovalHistory`, `AuditLog`, `IdempotencyRecord`, `TenantSessionDbConnectionInterceptor` + PostgreSQL RLS (`fpc_tenant_isolation_policy`).
- **Frontend Shell & Shared UI (Already Implemented):** `AppLayout`, `AppHeader`, `AppSidebar`, `baseApi` (`injectEndpoints`), `useFpcForm`, `Table`, `Select`, `Input`, `Modal`, `Button`, `Alert`, `Badge`, `PrintPortal`, `useFpcLetterhead`.

---

## 3. Shared Engines & Data Ownership Matrix

| Shared Engine / Table | Owner | Producers (Writes) | Consumers (Reads) |
|---|---|---|---|
| `inventory_stock_balances` & `inventory_stock_ledger` | Inventory (`IStockPostingService`) | Produce Purchase (+Produce), Order Stock from Supplier (+Input), Buyer Buy Commodity (-Produce), Farmer Order Products (-Input) | All 4 stock-moving features + Store inventory views |
| `party_ledger_entries` | Ledger (`IPartyLedgerService`) | Produce Purchase (Farmer credit/settlement), Order Stock (Supplier payable), Buyer Buy Commodity (Buyer receivable), Farmer Order Products (Farmer debit/wallet) | Farmer Transactions/Ledger, Supplier Details, Buyer Profile |
| `farmer_wallet_holds` & `withdrawal_requests` | Farmer Finance (`IFarmerFinanceService`) | Produce Purchase (wallet credit on approval), Farmer Order Products (optional wallet hold/debit), Withdrawal workflow | Farmer Overview, Ledger, Withdrawal History |
| `fpc_document_sequences` | Shared Sequence (`INumberSequenceService`) | Produce Purchase (`PUR-RCP-<FY>-<seq>`), Order Stock (`PO-...`), Buyer Sale (`SAL-...`), Farmer Order (`ORD-...`) | All 5 features |
| `commodity_tax_configs` | Catalog / Tax | Master Catalog / Admin | Produce Purchase (`OQ-05`), Buyer Buy Commodity, Order Stock, Farmer Order |

---

## 4. Cross-Feature Dependencies & Conflicts Resolved

1. **Produce Purchase → Buyer Buy Commodity:** Both operate on `stock_domain = Produce` in `Store(Warehouse)` using normalized `kg` quantities (`1 qtl = 100 kg`, `OQ-08`). `OQ-18` requires `inventory_stock_balances.on_hand_quantity >= 0` so Buyer Buy Commodity cannot sell more produce than Produce Purchase (or Opening Stock) has posted.
2. **Order Stock from Supplier → Farmer Order Products:** Both operate on `stock_domain = Input`. Farmer Order Products depends on SKU/input stock posted by Order Stock from Supplier (or Opening Stock).
3. **Supplier Details ↔ Order Stock from Supplier:** Supplier Details reuses the existing `Supplier`/`BusinessPartner` master and reads `party_ledger_entries` + PO/GRN history created by Order Stock from Supplier.
4. **Produce Purchase 21 Q&As (`OQ-01`–`OQ-21`) Resolved:** All 21 open questions are now confirmed business decisions (see `21 Question Answer.md` and `produce-purchase-implementation-plan.md` §25).
5. **Solo-Developer Sequencing:** Build **Produce Purchase** first (establishing `IStockPostingService`, `IPartyLedgerService`, `IFarmerFinanceService`, `FpcDocumentSequence`, and `commodity_tax_configs` cleanly), then **Supplier Details** / **Order Stock from Supplier**, then **Buyer Buy Commodity**, then **Farmer Order Products**.
