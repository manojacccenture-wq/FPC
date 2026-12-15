# FPC Produce Purchase (Flow 01)
## Consolidated Business Decisions – OQ-01 to OQ-21

**Project:** FPC  
**Frontend:** `D:\Manoj_Space\projects\FPC`  
**Backend:** `D:\Manoj_Space\projects\FPC Backend`  
**Document purpose:** Finalized business decisions for the Produce Purchase feature.

All 21 open questions have been reviewed and answered. The following requirements represent the confirmed business decisions and must be reflected consistently in the implementation plan, frontend, backend, database design, APIs, validations, workflows and test cases.

---

### OQ-01 – Payment Method Summary

The payment summary must dynamically change according to the payment method selected by the administrator.

There are three supported payment methods:

**1. Farmer Wallet**
- Display the amount that will be credited to the farmer's wallet.
- Wallet credit must happen only when the purchase is approved.
- The summary must clearly communicate the wallet credit amount.

**2. Cash**
- Display the cash payment amount.
- Do not display or create a wallet credit for this payment method.
- Cash settlement must be recorded separately.

**3. Bank Transfer**
- Display the bank transfer amount.
- Do not display or create a wallet credit for this payment method.
- Bank transfer settlement must be recorded separately with the required transfer details and proof.

The payment summary must remain accurate and consistent across the purchase entry screen, review screen and final purchase document.

Only the Farmer Wallet payment method can generate a wallet credit.

### OQ-02 – Cash and Bank Transfer Details

Cash and Bank Transfer must have separate settlement-recording workflows.

**Cash payment:**
- Cash must be recorded as a separate cash settlement transaction.
- Recording a purchase voucher must not automatically mean that cash has been paid.
- After purchase approval, the cash settlement must remain pending until the administrator separately records the cash settlement.

**Bank Transfer:**
The following details are required:
- Transfer amount.
- Farmer's verified bank account.
- Transfer date.
- UTR/reference number.
- Mandatory payment proof upload.

The uploaded proof must be stored and associated with the corresponding settlement record.

Uploading proof alone must not automatically mark a bank transfer as successfully settled.

Purchase approval and payment settlement must remain separate operations.

The system must maintain settlement status, settlement date, payment evidence and an audit history.

Duplicate settlement transactions must be prevented.

### OQ-03 – Farmer Eligibility

Only farmers satisfying both conditions can be selected for a new purchase:

- `RegistrationStatus = Approved`
- `IsActive = true`

The farmer selection dropdown must show only eligible farmers.

The same eligibility rules must be validated:
- In the frontend farmer selection.
- Before moving through the purchase workflow.
- Again by the backend when submitting the purchase.

Frontend filtering alone is not sufficient.

If a farmer becomes inactive after historical purchases have been created, those historical purchase records must remain accessible.

A farmer who is no longer eligible must not be allowed to create a new purchase.

### OQ-04 – Purchase Approval and Delivery Process

This feature supports a purchase approval workflow only.

The expected process is:

1. The farmer physically brings the produce.
2. The administrator records the produce details in the purchase entry screen.
3. The administrator reviews and submits the purchase.
4. The purchase status becomes `Pending Approval`.
5. An authorised FpcAdmin reviews the purchase.
6. The FpcAdmin approves or rejects the purchase.

There is no separate delivery confirmation process in this feature.

Do not introduce:
- Pending Delivery status.
- Goods Receipt Note (GRN).
- Delivery confirmation.
- Partial delivery workflow.
- A separate delivery approval stage.

The receiving godown must still be selected for every purchase line.

Stock and applicable wallet transactions must be posted only after purchase approval.

### OQ-05 – GST Calculation and Rounding

GST must be determined using the commodity-wise tax configuration.

Use the existing `commodity_tax_configs` table or its equivalent if it already exists in the project.

Rules:
- GST percentage must be retrieved from the commodity's configured tax information.
- Administrators must not manually enter GST percentages for individual purchase lines.
- If no tax configuration exists, the proposed technical fallback is 0%.
- The absence of tax configuration must be visible to administrators or flagged for configuration rather than silently treated as a verified legal tax rate.
- The GST percentage applied at the time of purchase must be stored as a snapshot so historical purchases remain accurate even if the commodity tax configuration changes later.

**Rounding rules:**
- Calculate each purchase line independently.
- Round each line amount to two decimal places.
- Calculate the grand total by adding the already-rounded line amounts.
- Do not apply another rounding operation to the grand total.

The backend must perform the authoritative GST and amount calculations. Frontend calculations are only for displaying previews.

### OQ-06 – Purchase Approval Permissions

Only `FpcAdmin` can approve or reject a purchase.

Permission rules:

- FpcAdmin: Can approve and reject purchases.
- Accountant: Cannot approve or reject purchases.
- TsfAdmin: Read-only access to FPC operational purchase data.

The backend must enforce these permissions. Hiding buttons in the frontend is not sufficient.

Preserve the existing `Permissions.IsAllowedRole` authorization approach and verify that its current role configuration supports this decision.

Do not introduce additional approval permissions for other roles.

### OQ-07 – Mandatory Rejection Reason

When an authorised FpcAdmin rejects a purchase, a rejection reason is mandatory.

Validation:
- Minimum length: 5 characters.
- Maximum length: 500 characters.
- Empty or whitespace-only reasons are not allowed.

The system must save:
- Rejection reason.
- Rejecting administrator.
- Rejection timestamp.

Both frontend and backend must validate the reason.

A rejected purchase must not generate:
- Stock inward entries.
- Farmer wallet credits.
- Successful payment settlement entries.

The rejected purchase must remain available in the system for historical reference and audit purposes.

### OQ-08 – Quantity Units and Conversion

The purchase feature supports two quantity units:

- Kilogram (kg).
- Quintal (qtl).

Both units can be used within the same purchase voucher.

Conversion rule:

**1 quintal = 100 kilograms.**

The backend must normalize all quantities into kilograms for inventory calculations.

Store:
- Original entered quantity.
- Original selected unit.
- Normalized quantity in kilograms.

Example:

| Commodity | Entered Quantity | Unit | Normalized Quantity |
|---|---:|---|---:|
| Paddy | 2 | Quintal | 200 kg |
| Maize | 150 | kg | 150 kg |

Total normalized inward quantity = 350 kg.

The original entered quantity and unit must remain available for display and historical reference.

The conversion must be performed and validated by the backend.

The design should allow additional units to be introduced in the future, but the current implementation must support only kg and quintal.

### OQ-09 – Godown and Store Mapping

Reuse the existing Store master.

A Godown is represented by an existing Store record where:

`StoreType = Warehouse`

Use the existing `StoreCode` as the Godown Code.

Do not create:
- A separate Godown master.
- A separate GodownCode field.
- A duplicate Store/Godown management structure.

The godown selection dropdown must show only eligible active warehouse stores belonging to the current tenant/FPC context.

Godown selection must happen independently for every purchase line.

Example:

| Godown Name | Godown Code |
|---|---|
| Jaipur Central | GD-001 |
| North Storage | GD-002 |
| South Storage | GD-003 |

When a purchase is approved, stock must be posted to the Store selected on the corresponding purchase line.

### OQ-10 – Payment Settlement Timing

Payment settlement timing depends on the selected payment method.

**Farmer Wallet:**
- Wallet credit must happen automatically when the purchase is approved.
- Wallet credit and the related purchase approval must be handled consistently and safely.
- Duplicate wallet credits must be prevented.

**Cash:**
- Purchase approval must not automatically mark cash as paid.
- Cash settlement remains pending.
- An administrator must separately record the cash settlement.

**Bank Transfer:**
- Purchase approval must not automatically mark the bank transfer as paid.
- Bank settlement remains pending.
- The administrator must separately record the transfer details and mandatory proof.

Stock posting and purchase approval can be completed while Cash or Bank Transfer settlement remains pending.

The system must prevent duplicate stock postings and duplicate wallet credits.

### OQ-11 – Purchase Workflow Stage Numbering

The purchase workflow must have exactly three numbered stages:

1. Enter Produce
2. Review
3. Receipt

These numbers and labels must be consistent across the purchase entry and review screens.

Do not retain the previous screenshot numbering of 2, 3 and 4.

The numbering is only a user-interface workflow presentation decision. It must not introduce a separate delivery stage or change the purchase approval and payment processes.

### OQ-12 – Remove Purchase Line

Every produce line must have a Remove action.

Rules:
- Administrators can remove unwanted purchase lines.
- The Remove action must be disabled when only one purchase line remains.
- At least one valid produce line must always exist before proceeding to Review.
- Removing a line must immediately recalculate the purchase totals.
- The updated totals must be reflected in the review screen.

The frontend must prevent an empty purchase voucher from being submitted.

The backend must also validate that at least one valid purchase line exists.

### OQ-13 – Purchase Voucher Reference Number

Use one consistent purchase reference format throughout the application:

`PUR-RCP-<FY>-<sequence>`

Example:

`PUR-RCP-2026-0025`

The same reference must be used in:
- Purchase document.
- Purchase approval queue.
- Farmer transaction history.
- Relevant ledger entries.
- Settlement records.
- Audit references.

The sequence must be unique within the applicable FPC and financial year.

Reference generation must be concurrency-safe. Two simultaneous purchases must never receive the same reference.

Do not use the previous screenshot format `PO-2026-0005`.

The financial-year segment must follow the existing project's configured financial-year convention.

### OQ-14 – Purchase Date Validation

Purchase dates must follow these rules:

- Future dates are not allowed.
- Backdating is allowed within the current financial year.
- Dates belonging to a previous financial year are not allowed under this decision.

Both frontend and backend must validate the purchase date.

Example using 14 December 2026 as the current date and FY 2026–27:

| Purchase Date | Result |
|---|---|
| 10 December 2026 | Allowed |
| 14 December 2026 | Allowed |
| 20 December 2026 | Not allowed – future date |
| 25 March 2026 | Not allowed – previous financial year |

Use the FPC's applicable financial-year configuration rather than relying only on the browser's local date or year.

### OQ-15 – Remove Payment Mode from Withdrawal

The Payment Mode field must be removed from the Farmer Wallet Withdrawal form.

Withdrawals to registered verified bank accounts are treated as Bank Transfers.

Expected behaviour:
- The administrator selects the farmer's registered verified bank account.
- The backend validates that the selected account belongs to that farmer.
- The backend verifies that the bank account is verified and eligible.
- Payment tracking and completion details must remain available.

Do not introduce a separate Payment Mode selection for this withdrawal flow.

This decision applies to farmer wallet withdrawals only. It must not remove or change the Cash, Bank Transfer or Farmer Wallet payment methods used in Produce Purchase.

### OQ-16 – Settle Now Functionality

The Settlement Progress card must provide a functional `Settle now` action.

This action must open a separate settlement workflow for pending Cash and Bank Transfer payments.

Expected process:

1. The administrator opens the Settlement Progress card.
2. The administrator selects a pending settlement.
3. The system displays the purchase reference, farmer information, payment method, amount and settlement status.
4. The administrator records the required settlement details.
5. The system validates the information.
6. The settlement is marked Settled only after the required settlement record is successfully completed.

**Cash settlement:**
- Record the cash settlement separately.
- Link it to the original purchase voucher.
- Save the settlement details, administrator and timestamp.

**Bank Transfer settlement:**
- Transfer amount.
- Farmer's verified bank account.
- Transfer date.
- UTR/reference number.
- Mandatory payment proof upload.

Uploading proof alone must not mark the settlement as successful.

The settlement process must:
- Prevent duplicate settlement.
- Maintain a complete audit history.
- Update the Settlement Progress card after successful settlement.
- Keep purchase approval and stock posting separate from payment settlement.
- Never create another purchase voucher or duplicate stock posting when settling an existing purchase.

The settlement workflow must be documented as a separate business process with its own frontend, backend, API, validation, persistence and test requirements.

### OQ-17 – Purchase Submission Remarks

There must be no purchase submission remarks or notes field.

Remove the remarks/notes field from:
- Purchase entry screen.
- Purchase review screen.
- Purchase document.
- Purchase submission workflow.

Do not introduce a `notes` field in the proposed purchase voucher entity or database schema merely to support submission remarks.

Rejection reasons are different and must remain available as a mandatory field when rejecting a purchase, as defined in OQ-07.

Do not combine purchase submission remarks with rejection reasons.

### OQ-18 – Negative Stock Prevention

The inventory system must block any stock movement that would result in a negative stock balance.

Rules:
- Opening stock must be recorded before outgoing stock can be issued.
- The backend must validate available stock before processing outgoing stock movements.
- If sufficient stock is unavailable, reject the outgoing transaction.
- Do not create an outgoing inventory ledger entry for a rejected transaction.
- Stock balances must never become negative.

The system must also handle concurrent outgoing stock requests safely so that multiple transactions cannot consume the same available stock.

A database-level constraint such as:

`inventory_stock_balances.on_hand_quantity >= 0`

should be considered alongside backend transactional validation.

**Important dependency:** The opening-stock module is not currently part of Produce Purchase. It must be delivered separately or planned before outgoing stock operations are enabled for godowns that do not yet have opening balances.

Produce Purchase inward transactions increase stock. This negative-stock rule primarily governs shared inventory behaviour and outgoing stock transactions.

### OQ-19 – Duplicate Commodities in a Purchase Voucher

The same commodity can appear on multiple purchase lines within one voucher.

Do not prevent duplicate commodity selection.

Example:

| Commodity | Quantity | Rate | Godown |
|---|---:|---:|---|
| Paddy | 100 kg | ₹25 | GD-001 |
| Paddy | 150 kg | ₹27 | GD-002 |

Both lines must remain separate.

Each line must have its own:
- Quantity.
- Unit.
- Rate.
- GST calculation.
- Total amount.
- Receiving godown.

Administrators must be able to edit or remove each occurrence independently.

Do not automatically merge lines containing the same commodity.

During approval, stock must be posted separately to the Store selected on each line.

### OQ-20 – Existing FPC Application Layout

The Produce Purchase feature must use the existing FPC application layout.

Reuse:
- `AppLayout`
- `AppHeader`
- `AppSidebar`

Do not reproduce the reference demo application's:
- Sidebar.
- Breadcrumb.
- `DEMO MODE` label.
- Global navigation design.

Only add the necessary feature pages and navigation entries within the existing FPC application shell.

Avoid unnecessary changes to shared layout components.

Any change to global navigation must be minimal and consistent with the current project architecture.

Preserve the existing application's UI/UX and layout.

### OQ-21 – New Purchase Shortcut from Farmer Transactions

Add a `New Purchase` action to the Farmer Transactions screen.

When an administrator clicks this action:

1. Navigate to the Produce Purchase entry screen.
2. Automatically preselect the farmer from the current Farmer Transactions context.
3. Display the selected farmer's name and ID.
4. Keep the farmer context available throughout the purchase entry and review workflow.

The shortcut must not bypass any existing purchase validation or workflow.

The backend must still validate that the farmer:
- Has Approved registration status.
- Is Active.

If the farmer becomes ineligible before submission, the backend must reject the new purchase.

The normal purchase workflow must still be followed:

Enter Produce → Review → Submit → Pending Approval → FpcAdmin Approval or Rejection.

---

## Overall Business Rules and Cross-Feature Consistency

The 21 decisions must be implemented as one connected business workflow rather than as isolated UI changes.

The following rules must remain consistent across all relevant features:

1. **Purchase approval and payment settlement are separate processes.**
2. Farmer Wallet payments are automatically credited on purchase approval.
3. Cash and Bank Transfer payments remain pending until separately settled.
4. Stock is posted only after purchase approval.
5. Rejected purchases must never post stock or wallet credits.
6. Every purchase line must have a valid receiving warehouse Store.
7. All inventory quantities must be normalized to kilograms.
8. Negative stock must never be permitted in outgoing inventory operations.
9. Only FpcAdmin can approve or reject purchases.
10. Farmer eligibility must be checked again by the backend during submission.
11. All purchase and settlement transactions must be auditable.
12. The same purchase reference must be used throughout related screens and records.
13. Duplicate wallet credits, stock postings and settlement transactions must be prevented.
14. Existing FPC application architecture, shared components and layout must be reused.
15. The existing API contracts and unrelated features must not be changed unnecessarily.

## Expected Implementation Coverage

These decisions must be reflected in the following implementation areas:

- Purchase entry and review screens.
- Purchase workflow and receipt/document screen.
- Farmer Transactions screen and New Purchase shortcut.
- Purchase approval and rejection workflow.
- Cash and Bank Transfer settlement workflow.
- Settlement Progress card and Settle now action.
- Farmer Wallet integration.
- Commodity and GST configuration.
- Existing Store/Warehouse integration.
- Inventory and stock ledger.
- Farmer bank account validation.
- Payment evidence storage.
- Purchase reference generation.
- Database entities, migrations and constraints.
- API request/response contracts.
- Backend business services and authorization.
- Frontend and backend validation.
- Audit logging.
- Unit, integration and end-to-end tests.

**Final status:** All 21 business open questions are answered and confirmed. These decisions are the source of truth for updating the Produce Purchase implementation plan. They describe approved requirements; they do not mean that implementation, APIs, database migrations or code changes have already been completed.