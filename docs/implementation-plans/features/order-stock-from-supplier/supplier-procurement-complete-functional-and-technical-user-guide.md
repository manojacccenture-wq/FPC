# Supplier Procurement (Purchase Orders) – Complete Functional and Technical Guide

**Date of investigation:** 17 December 2026
**Frontend:** `D:\Manoj_Space\projects\FPC`
**Backend:** `D:\Manoj_Space\projects\FPC Backend`
**Database inspected read-only:** `fpc_management_dev` (PostgreSQL)

> **Evidence note.** This guide is based on the current source code of both repositories and on a read-only inspection of `fpc_management_dev` on 17 December 2026. The frontend was already running at `http://localhost:5173` and the API at `http://localhost:5000`; an unauthenticated call to `GET /api/v1/supplier-procurement/catalogue` returned HTTP 401. No login credentials were available in this session, so screen behaviour is reconstructed from the React source, the existing component tests, and the data that the API/DB would return. I did not click through the live screens in a browser. Anything I could not verify is marked as such.

---

# PART A – FPC Admin User Manual (Non-Technical)

## A.1 What this feature is for

Supplier Procurement lets your FPC (Farmer Producer Company) **buy farming inputs from suppliers**. Examples are seeds, fertiliser, pesticide, equipment, tools and other farming inputs. You choose products, choose a supplier, place an order, and receive the goods into a warehouse.

The purchase order is the document you send to the supplier. It tells the supplier what to deliver, how much, at what price, and where. It is **not** the proof that goods arrived. The proof that goods arrived is a **Goods Receipt**, which you record when the delivery reaches the warehouse.

Two related features are different:

| Feature | What it buys | Who receives | Does stock change? |
|---|---|---|---|
| Produce Purchase | Farm produce (e.g. paddy) from farmers | FPC store | Yes, when the purchase voucher is completed |
| Buyer Buy Commodity | Produce sold by the FPC to a buyer | Buyer | Yes, stock goes out |
| **Supplier Procurement (this feature)** | **Farming inputs from suppliers** | **FPC warehouse** | **Only when goods are received** |

Placing a purchase order does **not** increase stock. Stock increases only when you confirm a Goods Receipt.

## A.2 Before you start – who must set up what

Some setup is done by the **TSF Admin**. Some is done by the **FPC Admin**. Both are needed before you can order.

| Prerequisite | Who is responsible | Where to go | What is needed | What happens if it is missing |
|---|---|---|---|---|
| Global Commodity master | TSF Admin | TSF Admin portal → **Master Catalog** (`/admin/catalog`) | The commodity must exist, be **Active**, and have `ItemKind` equal to `INPUT_SUPPLY` or `SERVICE_EQUIPMENT` | The product cannot be created. The Global Commodity dropdown in Manage Catalogue only shows active input/equipment commodities |
| GST / Tax rates | TSF Admin | TSF Admin portal → **Master Catalog** → **GST / Tax Rates** tab (`/admin/catalog`) | An active tax row for the Global Commodity. The row must be active today, and its effective-from date must be on or before the order date | The product still appears and can be ordered, but it shows **“GST not configured”** and is charged at 0% GST |
| FPC Suppliers | FPC Admin | **Suppliers** (`/fpc/suppliers`) | At least one supplier with status **Active** and a correct GSTIN and state | No supplier can be linked to a product, and no product will appear in the catalogue |
| FPC Warehouse store | FPC Admin | **Store Management** (`/fpc/stores`) | An **Active** store with store type **Warehouse** | Checkout cannot use a valid receiving warehouse, and the order is rejected |
| FPC input product catalogue | FPC Admin | **Manage Catalogue** (`/fpc/procurement/input-catalogue/manage`) | Input product, linked supplier price, and batch quantity | The product does not appear in the catalogue, or it appears with 0 availability |
| Product batches and availability | FPC Admin | Manage Catalogue → **+ Batch** | A batch number and available quantity | The product card shows **0 unit available** and **+ Add** is disabled |
| FPC profile (letterhead) | FPC Admin | **Profile / Statutory Registration** (`/fpc/dashboard`, `/fpc/register`) | FPC name, address, GSTIN, PAN, CIN, email, phone | The purchase order document shows blank or `—` values for missing fields |

**Important:** The FPC Admin can only see and change their own FPC’s data. Data of another FPC cannot be seen or changed. This is enforced by the server and by the database.

## A.3 Manage Catalogue – step by step

Open **Business Operations → Purchase Orders**, then click **Manage Catalogue** (or go directly to `/fpc/procurement/input-catalogue/manage`).

### A.3.1 The Manage Input Catalogue screen

You see a table with these columns:

- **Input Product:** name, SKU, pack description, unit, the linked Global Commodity, and a GST badge. The badge shows either `CGST x% + SGST y% | IGST z%` or `GST not configured`.
- **Category:** Seeds, Fertiliser, Pesticide, Equipment, Tools, or Farming Inputs.
- **Linked Suppliers & Pricing:** each supplier name, price per unit, a **Preferred** badge if set, an edit (pencil) button and a remove (bin) button.
- **Batches & Availability:** batch number, available quantity and unit, expiry date if set, edit and remove buttons.
- **Status:** Active or Inactive.
- **Actions:** **Edit**, **+ Supplier**, **+ Batch**.

Above the table are a search box (**Search by product name or SKU...**, runs after a 300 ms pause) and category filter pills. Below it is pagination.

### A.3.2 Create an input product

1. Click **Add Input Product**.
2. Fill these fields:

| Field | Mandatory | What it means |
|---|---|---|
| **Global Commodity** | Yes | The TSF master commodity this product belongs to. Only active `INPUT_SUPPLY` and `SERVICE_EQUIPMENT` commodities are listed. GST is looked up using this commodity. |
| **Product Name** | Yes | The name your buyers will see, for example “Neem Coated Urea 45 kg”. Maximum 200 characters. |
| **Category** | Yes | One of: Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming Inputs. The default is Fertiliser. |
| **Unit** | Yes | One of: `kg`, `bag`, `litre`, `unit`, `nos`, `kit`, `pack`. The default is `bag`. This unit is used for price, quantity, batches and receiving. |
| **Pack Description** | Yes | A short description of the pack, for example “45 kg HDPE Bag”. Maximum 150 characters. |

3. Click **Create Product**.

**What is generated automatically:** the **SKU**. It is created by the server in the format `INP-<financial year>-####`, for example `INP-2026-0006`. You cannot type or change it. When you edit a product later, the SKU is shown as read-only.

**Duplicate rule:** you cannot create the same product twice for the same FPC with the same commodity, name, pack and unit. The server returns a conflict message.

**New products start Active.** The “Product is active and visible in purchase catalogue” checkbox appears only when editing an existing product.

### A.3.3 Link suppliers and set prices

Click **+ Supplier** on a product row.

| Field | Mandatory | Meaning |
|---|---|---|
| **Active FPC Supplier** | Yes | Only active suppliers from your Supplier Master. When editing an existing link, this is locked. |
| **Unit Price (₹ per unit)** | Yes | The supplier’s price for **one unit** of the product. Must be greater than zero. |
| **Supplier SKU** | No | The supplier’s own code for the product. If left blank, the system uses the FPC product SKU. |
| **Set as preferred supplier...** | No | Makes this supplier the default supplier and price for the catalogue card. The first supplier linked to a product is automatically preferred. |

Click **Save Supplier Link** (or **Update Offer** when editing). One supplier can be linked only once per product. Setting a new preferred supplier removes the Preferred flag from the other suppliers of that product.

**How price is chosen in the catalogue:** the preferred supplier’s price is shown. If several suppliers are preferred or none is marked, the lowest price is used.

### A.3.4 Add batches and availability

Click **+ Batch** on a product row.

| Field | Mandatory | Meaning |
|---|---|---|
| **Batch Number** | Yes | Your batch reference, e.g. `BATCH-PAD-01`. Up to 80 characters. The same batch number on the same product updates the existing batch instead of creating a second one. |
| **Available Qty (unit)** | Yes | How many units are available for ordering from this batch. Must be 0 or more. |
| **Expiry Date** | No | Optional expiry date. Expired batches are ignored when the catalogue calculates availability. |

Click **Save Batch**. To change a batch, use the pencil button; the same form updates the batch.

**How availability works:** the quantity on the product card is the **total of all non-deleted, non-expired batches** of that product. It is **not** the stock balance from the warehouse. Receiving goods into inventory does not change batch availability (see A.8 and A.9).

### A.3.5 Edit, deactivate, and remove

- **Edit** opens the product form. You can change commodity, name, category, unit, pack and Active status. You cannot change the Global Commodity if the product already has purchase order lines or input stock history. In that case, make the product inactive and create a new one.
- **Remove supplier link** and **Remove batch** hide the record. They do not physically delete it, and the removed supplier or batch no longer appears in the catalogue.
- Making a product **Inactive** removes it from the purchase catalogue. It still shows in Manage Catalogue.

After saving, a green confirmation message appears above the table. The product list and catalogue refresh automatically.

## A.4 Browse products and add to cart

Open **Purchase Orders** from the left menu. The first tab is **Product Catalogue & Cart** (`/fpc/procurement/input-catalogue`).

### A.4.1 What appears on this screen

- Top right buttons: **Manage Catalogue** and **View Purchase Orders (n)**. The number is the total count of purchase orders.
- Two tabs: **Product Catalogue & Cart** (with the number of cart lines) and **Purchase Orders** (with the number of orders awaiting delivery).
- Text: `n Products Available in Master Catalogue`.
- Search box with the placeholder **Search seed, fertiliser, pesticide, equipment...**
- Category filter pills: All, Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming inputs.
- A grid of product cards, 24 per page, with pagination if there is more than one page.
- On the right, the **Your Order Cart** panel.

### A.4.2 When a product does NOT appear

A product appears in this catalogue only if **all** of these are true:

1. The input product is **Active** and not deleted.
2. It has at least one supplier link to an **Active** supplier of your FPC that is not deleted.

So a product with no supplier link, or whose only supplier is inactive, does not appear at all. An example in the current database: the product “jankirama” has its only supplier link removed, so it is hidden from the catalogue.

### A.4.3 Reading a product card

A card shows:

- **Category chip** on the left, e.g. `SEEDS`.
- **Availability** on the right, e.g. `20 kg available`. This is the sum of valid batches. It is not warehouse stock.
- **Product name**.
- **Pack description · Supplier name**. The supplier is the preferred supplier (or lowest-priced supplier).
- **Batch: xxx · Exp: date**. If there is no batch, it shows `Batch: N/A`. If no expiry, `Exp: N/A`.
- **Price** per unit, e.g. `₹20 / kg`. This is the selected supplier’s unit price, exclusive of GST.
- **GST chip**. Examples: `IGST 5%`, `CGST 2.5% + SGST 2.5%`, `GST 0% (Exempt)`, or `GST not configured` in a warning colour. Hovering the chip shows both the CGST+SGST and IGST rates.
- **Quantity stepper** (`− 0 +`) and either **+ Add** or the text **n in cart**.

### A.4.4 Add, change, remove

- Click **+ Add** to add one unit. The button is disabled when availability is 0.
- Use the stepper on the card or in the cart to increase or decrease. The quantity cannot go above the whole-number part of the available batch quantity, and cannot go below zero. At zero in the cart, the line is removed.
- In the cart, click the bin icon to remove one line, or **Clear all** to empty the cart.
- Totals in the cart update immediately: **Total items** (lines and units), **Subtotal**, **Applicable GST**, and **Grand Total**.

**If + Add is disabled:** the availability is 0. Go to Manage Catalogue and add a batch with quantity, or correct the expiry date. A product with a supplier and price but no batch cannot be added.

**If the cart is empty:** **Proceed to Checkout →** is disabled.

**Cart memory:** the cart is kept only in the browser session (in application memory). It survives moving between screens inside the app, but it is lost if you reload the page or close the browser. It is cleared after a purchase order is created.

## A.5 Understand GST in simple words

- **Who sets GST?** The **TSF Admin**. You, as FPC Admin, cannot set GST rates. You only see the result.
- **Where?** TSF Admin portal → **Master Catalog** → **GST / Tax Rates** tab. Each row belongs to one Global Commodity and has CGST %, SGST %, IGST %, an effective-from date, an optional effective-to date, and an active flag.
- **Why the card shows GST:** the product’s Global Commodity is matched to the active tax row for **today**. If an active row covers today, the product shows the rates. If there is no active row for that commodity, or it is not yet effective, the product shows **GST not configured**.
- **CGST, SGST and IGST:** the system first decides whether the supply is **Intra-State** or **Inter-State**. It compares the supplier’s state and the FPC’s state. It uses the first two digits of the GSTIN when a GSTIN is present; if not, it uses the state code, then the state name.
  - Same state = **Intra-State** = **CGST + SGST** are charged.
  - Different state = **Inter-State** = **IGST** is charged.
- **How GST affects the price:** the unit price is tax-exclusive. GST is added on top. Example: 5 kg × ₹20 = ₹100 taxable; 5% IGST = ₹5; line total = ₹105.
- **At checkout:** when you change the supplier, warehouse, or order date, the screen asks the server for a fresh tax preview. The server recalculates using the selected supplier, the selected warehouse and the order date, then the screen shows the server’s amounts.
- **If GST is not configured:** a yellow warning appears. The line is saved with 0% GST and the order is marked with a tax warning. The order can still be placed. Ask TSF Admin to add the tax configuration before you order.
- **Why the saved order keeps its tax values:** placing the order stores the tax rates, CGST/SGST/IGST amounts, taxable amount and totals on the order and its lines. If TSF Admin changes the tax rate later, old purchase orders and their documents do not change.
- **Current data example (17 Dec 2026):** only two commodities have tax rows: `PADDY` (1% + 2% CGST/SGST, 3% IGST) and `PADDY_SEED` (2.5% + 2.5%, 5% IGST). Other products in use, such as `BEE_COLONIES`, `MUSHROOM_SPAWN` and `SOLAR_PUMPS`, show “GST not configured”.
- **A real data mismatch to know about:** the FPC “Testing_Flow_Reworked files” has state Jharkhand but GSTIN starting `21` (Odisha). Its supplier SUP-001 has state Odisha but GSTIN starting `29` (Karnataka). Because the GSTIN prefix is checked first, the system treats this supplier as a different state and charges **IGST 5%**, not CGST + SGST. If you expect CGST + SGST, ask the FPC Admin to correct the GSTIN on the supplier record.

This is not tax advice. It describes how the software behaves.

## A.6 Checkout and creating a Purchase Order

From the cart, click **Proceed to Checkout →** (`/fpc/procurement/input-catalogue/checkout`). If the cart is empty, the page says so and offers **Browse Product Catalogue**.

The page has four numbered sections:

### Step 1 – Supplier Selection (mandatory)

Choose from active suppliers in your Supplier Master. The first cart product’s default supplier is preselected. A supplier summary card appears with code, name, category, contact person, phone, GSTIN, address and payment terms. The list shows up to 100 active suppliers.

**Note:** the dropdown shows **all** active suppliers. If you pick a supplier that is not linked to one of the products in the cart, the server rejects the order with: *“Selected supplier does not offer '<product>'.”* Use the supplier that is linked to the products.

### Step 2 – Delivery Store & Warehouse Destination (mandatory)

Choose from your eligible warehouses. Only an **Active** store with type **Warehouse** is accepted by the server. A summary card shows store code, name, location, address, manager and contact. The first eligible warehouse is preselected.

### Step 3 – Schedule & Order Details

- **Order Date:** required. Defaults to today.
- **Expected Delivery Date:** required. Defaults to today + 7 days. It cannot be before the order date.
- **Auto PO Number:** a preview, e.g. `PO-2026-0006`. This is only a preview. It is not reserved.
- **Remarks:** the current screen has a **hidden** field for remarks. There is no visible box to type remarks. The value sent is empty unless the form is changed in code. (Verified defect in the UI; the backend and validation do support remarks.)

### Step 4 – Ordered Products & Tax Summary

- If any line has no GST configuration, a yellow warning appears: lines will be recorded with 0% GST until TSF Admin configures it.
- The products table shows product, pack, category, quantity, unit, unit price, GST breakdown and line total. Values come from the server tax preview once supplier, store and date are valid.
- **TotalsCard** shows subtotal, total GST, grand total and amount in words.
- Buttons: **Back to Cart** and **Confirm & Place Purchase Order**.

### What the user provides vs what is generated

| Value | Source |
|---|---|
| Supplier, warehouse, order date, expected delivery date | You choose |
| Products, quantities, units | From your cart |
| Unit price | From the chosen supplier’s linked price |
| GST and totals | Server calculates on order date |
| PO number | Server allocates at submit, e.g. `PO-2026-0001` |
| Financial year | Server derives from the order date (Indian financial year) |
| Amount in words | Server generates |
| Supplier/store name and address | Snapshotted from current records |

### After submit

- The server saves the order with status **Pending Delivery**.
- The cart is cleared.
- The browser opens `/fpc/procurement/purchase-orders/<id>?created=1`. A **Purchase Order Created Successfully** modal opens with the document and a green banner: *“Purchase Order <number> has been created with status Pending Delivery. Inventory will be updated upon goods receipt.”*
- Closing the modal leaves the same order document page.

If the server rejects the order, an error alert at the top of the form shows the message. The cart is not cleared.

## A.7 Tracking Purchase Orders

Open **Purchase Orders** tab (`/fpc/procurement/purchase-orders`). You see:

- **Summary cards:** Total Orders, Pending Delivery, Partially Received, Completed / Received, and Total Value. They are calculated with the current search and status filter.
- **Search:** by PO number, supplier name, supplier code, store name or product name.
- **Status filter pills:** All, Pending Delivery, Partially Received, Received. (Cancelled exists in the data model and status badge, but there is no Cancelled filter pill and no cancel action in this UI.)
- **Table columns:** PO Number, Order Date, Supplier (name and code), Delivery Store (name and location), Total (₹), Expected Delivery, Status, Actions.
- **Actions:** **View** always; **Receive** only when the order has an outstanding quantity and the status is not Received or Cancelled.
- Pagination with page-size selector (default 10 per page).

### Status meanings

| Status | Meaning |
|---|---|
| **Pending Delivery** | Order placed; no quantity received yet |
| **Partially Received** | At least one line has some received quantity, but not all lines are complete |
| **Received** | Every line has received quantity equal to or greater than ordered quantity |
| **Cancelled** | Exists in the system but no action in this UI creates it |

### Viewing an order

Click **View** to open `/fpc/procurement/purchase-orders/:poId`. This single page is both the order view and the document. It shows the purchase order as a printable document with:

- FPC letterhead: name, registered office, CIN, GSTIN, PAN, email, phone
- PO number, date, status
- Vendor/Supplier party block with code, GSTIN, contact, address, payment terms
- Delivery destination block with store code, address, manager and expected delivery date
- Line items with product, pack, category, quantity, received quantity, unit rate, GST rate and amount
- Subtotal, Applicable GST, Grand Total, and amount in words
- Remarks if present
- A warning callout if the order has an unconfigured-tax warning
- Static terms and conditions and the authorised signatory (FPC name)

Buttons: **Download File** and **Print Purchase Order**. Both use the browser print flow (print or save as PDF). There is no server-generated PDF file. A **Back to Purchase Orders** button returns to the list. Received quantities are visible on the order lines and in the status.

## A.8 Receiving goods

Goods arrive at the warehouse. Record the receipt as follows.

1. Open **Purchase Orders**.
2. Find the order. Click **Receive** on the row (it appears only if something is outstanding).
3. The **Receive Goods & Inward Stock · PO-xxxx** window opens. It shows supplier, delivery warehouse, and each outstanding line with ordered, already received, remaining, and a box for **Receiving Now**.
4. Fill:
   - **Delivery Challan / Invoice No. (mandatory):** up to 64 characters. It must be unique for this purchase order. The same challan number cannot be entered twice on the same order.
   - **Receiving Officer (optional):** pre-filled with the logged-in user’s full name. Up to 150 characters.
   - **Warehouse Bay / Inspection Notes (optional):** free text up to 500 characters. This is only a note. There is no inspection approval or rejection step.
   - **Receiving Now for each line:** 0 or more, and not more than the remaining quantity. You can also click **Receive All Remaining Outstanding**.
5. Enter a quantity greater than zero for at least one line.
6. Click **Confirm Goods Receipt & Update Inventory**.

**What happens next:**

- A goods receipt is saved with its lines.
- Each line’s received quantity on the order increases.
- Order status becomes **Partially Received** if some quantity is still outstanding, or **Received** if all lines are complete.
- Inventory is updated immediately for each received line: an Inward entry is added to the stock ledger and the warehouse’s input stock balance increases.
- A green notification says: *“Goods receipt confirmed for PO-xxxx. n inventory line(s) updated.”*

**If the supplier delivers less than ordered:** enter only the quantity that actually arrived and confirm. The order stays **Partially Received**. Record the rest in a later goods receipt with a new challan number. Do not enter a quantity larger than the remaining quantity; the form and server reject it.

**Important verified limitation:** receiving goods updates inventory, but it does **not** create or change the product’s batch quantity in Manage Catalogue. The catalogue’s “available” number comes only from manually entered batches.

## A.9 Common problems and solutions

Each item below is either a **verified behaviour of the current code/data** or a **general troubleshooting case**.

| Problem | What you see | What it usually means | What to check / do | Who can fix |
|---|---|---|---|---|
| No products appear | Empty catalogue message | No active product with an active supplier link for your FPC | Check the product is Active and has a linked Active supplier. Check the supplier is Active. Check you are in the correct FPC | FPC Admin |
| Product missing from catalogue | It exists in Manage Catalogue but not in catalogue | Only supplier link removed, supplier inactive, or product inactive | In Manage Catalogue, add a supplier link or reactivate the product | FPC Admin |
| Product shows 0 availability | `0 kg available`, **+ Add** disabled | No non-expired batch, or batch quantity 0 | Add a batch or update its quantity/expiry. Remember stock receipts do not update batches | FPC Admin |
| Supplier not linked | “No suppliers linked” in Manage Catalogue; product absent from catalogue | No `input_product_suppliers` row | Use **+ Supplier** and save a price greater than 0 | FPC Admin |
| Price missing | Backend message “Price for 'X' is not configured” on checkout | Supplier link has price 0 or is missing | Edit the supplier price; it must be greater than 0 | FPC Admin |
| GST not configured | Warning badge on card; yellow warning at checkout | No active `commodity_tax_configs` row for the product’s Global Commodity effective today, or effective date is not yet reached | Ask TSF Admin to add or activate GST for the correct commodity. Check that the product is linked to the right commodity | TSF Admin |
| Add to Cart not working | **+ Add** greyed out | Availability is 0 | Add a batch with quantity | FPC Admin |
| Quantity exceeds available | Stepper will not go higher | Limit is the whole-number part of batch availability | Add more batch quantity if genuinely available | FPC Admin |
| Checkout validation failure | Red text under a field or alert at top | Missing supplier/store, missing date, delivery date before order date, or empty cart | Fill the field shown; ensure delivery date is not before order date | FPC Admin |
| Order rejected: supplier does not offer product | Error alert | The selected supplier is not linked to one of the cart products | Select the supplier linked to all cart products, or remove the product | FPC Admin |
| Warehouse rejected | Error alert: receiving location must be an active Warehouse store | Selected store is Retail or Inactive | Create/activate a Warehouse store and select it | FPC Admin |
| Duplicate submission | Second click does nothing / same result | The form disables the button while saving and sends an idempotency key. Repeating the same request returns the same order instead of creating a second one | Wait for the result. If you are unsure, open Purchase Orders and check | FPC Admin |
| PO number issue | Preview differs from final number | The preview is not reserved. The real number is allocated at submit | Always use the number on the created order and document | — (expected behaviour) |
| GST is IGST when CGST+SGST expected | Card shows `IGST x%` | Supplier and FPC state or GSTIN prefixes differ. GSTIN prefix is checked first | Correct supplier GSTIN or FPC GSTIN if it is wrong | FPC Admin |
| GST rate looks wrong | GST configured shows a different rate | Tax row belongs to another commodity, or effective dates changed | Check the product’s Global Commodity and TSF tax config | TSF Admin |
| Goods Receipt fails: challan duplicate | “A goods receipt with this delivery challan number already exists for this purchase order.” | Same challan used before on this PO | Use the actual challan number of this delivery | FPC Admin |
| Goods Receipt fails: quantity exceeds | “Receiving quantity exceeds outstanding quantity...” | Entered more than remaining | Enter the actual received amount, up to remaining | FPC Admin |
| Goods Receipt fails: cancelled PO | “Cancelled purchase orders cannot receive goods.” | Order is Cancelled | Not applicable in current UI; no cancel action exists | Technical |
| Inventory not updating | Stock balance unchanged | Receipt was not confirmed, or transaction rolled back, or you are looking at catalogue availability (which is batch-based, not stock) | Open the PO; confirm status and receipts. Remember catalogue availability is not stock | FPC Admin / Technical |
| Page shows an error | Red alert with Retry | API error, session expired, or permission issue | Click Retry. If 401/403, log in again or check role/permissions | FPC Admin / Technical |
| Remarks cannot be entered | No remarks field at checkout | Verified UI defect: the field is hidden | Do not rely on remarks in the UI until it is fixed | Technical |

---

# PART B – Developer and System Administrator Technical Documentation

## B.1 Frontend folder and component architecture

### B.1.1 Routes

File: `src/roles/fpc-admin/routing/index.tsx`

Parent `/fpc` uses `RoleGuard allowedRoles={['FpcAdmin', 'TsfAdmin']}` and `FpcAdminLayout`. Each Supplier Procurement child route is wrapped in `RoleGuard allowedRoles={['FpcAdmin']}`:

| Route | Page component | Lazy import name |
|---|---|---|
| `/fpc/procurement/input-catalogue` | `PurchaseCataloguePage` | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseCataloguePage.tsx` |
| `/fpc/procurement/input-catalogue/manage` | `ManageInputCataloguePage` | same folder |
| `/fpc/procurement/input-catalogue/checkout` | `PurchaseOrderCheckoutPage` | same folder |
| `/fpc/procurement/purchase-orders` | `PurchaseOrdersPage` | same folder |
| `/fpc/procurement/purchase-orders/:poId` | `PurchaseOrderDocumentPage` | same folder |

Navigation: `src/shared/layout/navigation.config.ts` → FpcAdmin → Business Operations → **Purchase Orders** (`/fpc/procurement/purchase-orders`, `activePaths: ['/fpc/procurement/input-catalogue']`). The Manage and Checkout routes are not in `activePaths`, so the sidebar stays highlighted on the catalogue route only.

### B.1.2 Folder map

```
src/features/supplier-procurement/
├─ api/purchaseOrdersApi.ts            RTK Query endpoints
├─ components/
│  ├─ catalogue/CatalogueFilters.tsx
│  ├─ catalogue/CatalogueGrid.tsx
│  ├─ checkout/CheckoutProductsTable.tsx
│  ├─ document/PurchaseOrderDocument.tsx
│  ├─ manage/InputProductFormModal.tsx
│  ├─ manage/LinkSupplierModal.tsx
│  ├─ manage/AddBatchModal.tsx
│  ├─ orders/PurchaseOrderSummaryCards.tsx
│  ├─ orders/PurchaseOrderTable.tsx
│  └─ receipt/ReceiveGoodsModal.tsx
├─ constants/catalogueCategories.ts
├─ hooks/useCart.ts
├─ hooks/useCatalogueFilters.ts           (also usePurchaseOrderFilters)
├─ hooks/usePurchaseOrderForm.ts
├─ hooks/useReceiveGoodsForm.ts
├─ schemas/inputCatalogue.schema.ts
├─ schemas/purchaseOrder.schema.ts
├─ schemas/goodsReceipt.schema.ts
├─ store/cartSlice.ts
├─ types/supplierProcurement.types.ts
├─ utils/supplierProcurement.utils.ts
├─ utils/numberToIndianWords.ts
├─ utils/purchaseOrderReceiptModel.ts
└─ SupplierProcurement.test.tsx
src/roles/fpc-admin/features/supplier-procurement/pages/  (5 pages above)
src/shared/api/endpoints/supplierProcurement.endpoints.ts
src/shared/components/{ProductCard,CartPanel,QuantityStepper,StockAvailabilityLabel,
  SupplierSummaryCard,StoreSummaryCard,TotalsCard,ReadOnlyLineTable,
  ReceiveQuantityTable,NumberedSectionCard,EntitySelect}.tsx
src/shared/components/receipt/*     TransactionReceipt shell used by PO document
```

### B.1.3 Component hierarchy

```mermaid
flowchart TD
  R[FpcAdminLayout / sidebar] --> C[PurchaseCataloguePage]
  C --> F[CatalogueFilters]
  C --> G[CatalogueGrid]
  G --> PC[ProductCard]
  PC --> QS1[QuantityStepper]
  PC --> SAL[StockAvailabilityLabel]
  C --> CP[CartPanel]
  CP --> QS2[QuantityStepper]
  C --> PG[Pagination]

  C -->|Manage Catalogue| M[ManageInputCataloguePage]
  M --> T[Table]
  M --> IPM[InputProductFormModal] --> RHF1[useFpcForm + zod]
  M --> LSM[LinkSupplierModal] --> RHF1
  M --> ABM[AddBatchModal] --> RHF1
  M --> PG

  C -->|Checkout| K[PurchaseOrderCheckoutPage]
  K --> NSC[NumberedSectionCard]
  K --> ES[EntitySelect]
  K --> SSC[SupplierSummaryCard]
  K --> STC[StoreSummaryCard]
  K --> CPT[CheckoutProductsTable] --> RLT[ReadOnlyLineTable]
  K --> TC[TotalsCard]

  C -->|Purchase Orders| L[PurchaseOrdersPage]
  L --> PSC[PurchaseOrderSummaryCards]
  L --> PT[PurchaseOrderTable]
  L --> RGM[ReceiveGoodsModal]
  RGM --> RQT[ReceiveQuantityTable]

  L -->|View| D[PurchaseOrderDocumentPage]
  D --> POD[PurchaseOrderDocument]
  POD --> TR[TransactionReceipt]
  POD --> PP[PrintPortal]
```

### B.1.4 Responsibilities of important files

| File | Responsibility |
|---|---|
| `purchaseOrdersApi.ts` | All 19 RTK Query hooks. `transformResponse` unwraps `ApiResponse<T>.data`. Tag invalidation as described in B.3. |
| `supplierProcurement.endpoints.ts` | Route constants under `/supplier-procurement/...`. Base URL is `/api/v1` from `VITE_API_BASE_URL`. |
| `cartSlice.ts` | Redux slice named `supplierProcurementCart`; state `{ items: CartItemState[], activeTab }`. Pure reducers clamp quantities. |
| `useCart.ts` | Maps Redux state to `computeCartTotals` and exposes `addProduct`, `increment`, `decrement`, `remove`, `clear`. |
| `useCatalogueFilters.ts` | Local filter state for catalogue (search, category, page, pageSize=24) and purchase orders (search, status, page, pageSize=10). |
| `usePurchaseOrderForm.ts` | react-hook-form + zod; defaults: supplier from cart item, order date today, delivery today+7 in `DD-MM-YYYY`. |
| `useReceiveGoodsForm.ts` | react-hook-form + zod with `useFieldArray` for lines; defaults receiving officer to `auth.currentUser.fullName`. |
| `schemas/*.ts` | Client validation. Input product/link/batch, checkout dates and remarks max 500, goods receipt challan required/max 64, officer max 150, notes max 500, at least one positive line. |
| `supplierProcurement.utils.ts` | `computeLineAmounts`, `computeCartTotals`, `formatGstPercent`, `formatUnitQuantity`, status label/code, date helpers, `createIdempotencyKey`, `extractApiErrorMessage`. |
| `purchaseOrderReceiptModel.ts` | Maps `PurchaseOrderDocumentDto` to the shared `TransactionReceiptModel`: header, supplier/destination party blocks, lines, summary, warning callout, remarks, static terms. |
| `ProductCard.tsx` | Shared card. Disables stepper and Add when `availableQuantity <= 0`; `max = Math.floor(availableQuantity)`. |
| `CartPanel.tsx` | Right-side cart. Checkout button disabled when no lines. |
| `TransactionReceipt` + `useReceiptPrint` + `PrintPortal` | Shared printable document shell. Download/Print uses browser print media, not a PDF service. |

## B.2 UI-to-code mapping

| UI element | Component | State / hook | Event handler | API / Redux action | Result |
|---|---|---|---|---|---|
| Catalogue search | `CatalogueFilters` | `filters.search` via `useCatalogueFilters` | `onChange → setSearch` | `useGetCatalogueQuery({search, category, pageNumber, pageSize})` | Server query with `search` (name or SKU, case-insensitive `contains`) |
| Category pills | `CatalogueFilters` / `FilterPills` | `filters.category` | `setCategory` | `GET /supplier-procurement/catalogue?category=...` | Server filters by `InputProductCategory` enum; `All` omitted |
| Product card | `CatalogueGrid → ProductCard` | `products` from query, `quantities` from cart | `onAdd`, `onIncrement`, `onDecrement` | Redux `addCartItem` / `incrementCartItem` / `decrementCartItem` | Cart clamps to `availableQuantity` |
| GST chip | `ProductCard` via `CatalogueGrid` | computed `formatGstPercent` | — | none | Shows `GST not configured`, `IGST x%`, `CGST x% + SGST y%`, or `GST 0% (Exempt)` |
| Quantity stepper | `QuantityStepper` | local/cart `quantity` | `onChange` | Redux | Decrement to 0 removes the line |
| Cart totals | `CartPanel` | `liveCartTotals = computeCartTotals(liveCartItems)` | — | none (client math) | Card prices/GST are overlaid from the current catalogue page when present |
| Remove / Clear | `CartPanel` | cart items | `onRemove`, `onClear` | Redux `removeCartItem`, `clearCart` | Line removed / cart emptied |
| Proceed to Checkout | `CartPanel` | `cart.totals.totalItems` | `navigate` | Route change | `/fpc/procurement/input-catalogue/checkout` |
| Supplier select | `PurchaseOrderCheckoutPage` + `EntitySelect` | `watch('supplierId')`, `effectiveSupplierId` | `setValue`, `clearErrors` | `useGetSuppliersQuery({status:'Active',pageNumber:1,pageSize:100})`, `useGetSupplierByIdQuery` | Summary card; triggers tax preview |
| Warehouse select | same | `effectiveStoreId` | `setValue` | `useGetEligibleWarehousesQuery`, `useGetStoreByIdQuery` | Summary card; triggers tax preview |
| Dates | `DatePicker` via `Controller` | `orderDate`, `expectedDeliveryDate` | `field.onChange` | — | ISO conversion for preview and submit; min date on delivery = order date |
| PO preview | `NumberedSectionCard` right text | `nextPoPreview` | — | `useGetNextPoNumberQuery({orderDate})` | Read-only `PO-<FY>-####` |
| Tax preview | `CheckoutProductsTable` + `TotalsCard` + warning Alert | `taxPreview` | — | `usePreviewPurchaseOrderTaxQuery({supplierId, storeId, orderDate, lines})` | Server-authoritative prices, GST and totals |
| Submit PO | Button in step 4 | `isCreating`, `idempotencyKey` (useState random once) | `onSubmit → handleSubmit` | `createPurchaseOrder` → `POST /purchase-orders` | On success: `cart.clear()`, navigate to `/purchase-orders/:id?created=1` |
| PO list search/status/page | `PurchaseOrdersPage` | `usePurchaseOrderFilters` | setters | `useGetPurchaseOrdersQuery`, `useGetPurchaseOrderSummaryQuery` | Server-filtered paged list and KPIs |
| View PO | `PurchaseOrderTable` | — | `onView` | navigate | Document/detail page |
| Receive | `PurchaseOrderTable` + `ReceiveGoodsModal` | `receiveTarget` | `setReceiveTarget`, `useReceiveGoodsForm` | `useGetReceivableLinesQuery`, `useCreateGoodsReceiptMutation` | Invalidates PO, list, summary, receipt, Stock, INPUT_CATALOGUE tags |
| Manage list | `ManageInputCataloguePage` | local filters, debounced search 300 ms | — | `useGetInputProductsQuery` | Paged admin list including inactive products |
| Add/Edit product | `InputProductFormModal` | `useFpcForm`, defaults from row | `createInputProduct` / `updateInputProduct` | `POST /input-products` / `PUT /input-products/{id}` | Invalidates `INPUT_CATALOGUE` and PO `LIST` |
| Link supplier / price | `LinkSupplierModal` | `useFpcForm` | `linkInputProductSupplier` | `POST /input-products/{id}/suppliers` | Upsert by product+supplier; sets preferred flag |
| Add/Edit batch | `AddBatchModal` | `useFpcForm` | `addInputProductBatch` | `POST /input-products/{id}/batches` | Upsert by batch number |
| Remove supplier/batch | row buttons | — | `removeSupplier`, `removeBatch` | `DELETE /input-products/{id}/suppliers/{linkId}`, `DELETE /input-products/{id}/batches/{batchId}` | Soft delete |

## B.3 Frontend state management

- **RTK Query owns server data:** catalogue page, catalogue summary, admin input products, PO list, PO summary, PO detail/document, receivable lines, receipts, suppliers, warehouses, store/supplier profile, tax preview, next PO number.
- **Redux owns cart:** slice key `supplierProcurementCart` registered in `src/app/store/rootReducer.ts`. State is in memory only. There is **no** redux-persist or `localStorage` persistence. Cart survives route changes and is cleared by `cart.clear()` after a successful PO creation.
- **Local state owns UI filters and modal state:** catalogue filters (`useCatalogueFilters`), PO filters (`usePurchaseOrderFilters`), Manage filters and modal state, checkout `submitError` and `idempotencyKey`, receive form state. Page sizes: catalogue 24, manage 10, POs 10 (selector), suppliers 100 at checkout and 200 in link modal.
- **Catalogue live merge:** `PurchaseCataloguePage` maps cart items onto the products of the **currently loaded catalogue page** and recomputes totals. If a cart product is not on the current page, its stored price/GST remains until checkout’s tax preview refreshes it. `getCatalogue` and `getInputProducts` set `keepUnusedDataFor: 0`.
- **Cache invalidation (tags):**
  - Catalogue queries provide tags `{Catalog, INPUT-<productId>}` and `{Catalog, INPUT_CATALOGUE}`.
  - Manual tax preview is a query with body (`POST .../preview-tax`) and `keepUnusedDataFor: 0`; it re-runs when args change.
  - Create PO invalidates `{PurchaseOrder, id}` and `{PurchaseOrder, 'LIST'}`. It does **not** invalidate the PO summary tag, so the summary cards may stay stale until refetch.
  - Goods receipt invalidates PO id, PO list, PO summary, PurchaseReceipt id, `Stock`, and `INPUT_CATALOGUE`.
  - Input product/link/batch mutations invalidate `INPUT_CATALOGUE` and PO `LIST` (so the catalogue and category badges refresh).
  - Missing invalidation: creating a supplier via Business Partners does not invalidate supplier query tags here; modals refetch on open.
- **Errors:** RTK errors are converted by `extractApiErrorMessage` (reads `data.errors` first, then `data.message`, `data.detail`, `data.title`, `error.message`, fallback). `useApiErrorHandler` is used in Manage and Receive forms.
- **Pagination/filtering:** all filtering is server-side via query params. Changing search/category resets page to 1. Manage search is debounced; catalogue and PO search are not debounced.

## B.4 API inventory

All routes are under `/api/v1/supplier-procurement` (`SupplierProcurementController`, `[Authorize(Policy = AuthenticatedOnly)]`). Every action has a dynamic policy `Perm:<permission>` via `RequirePermissionAttribute`.

Permissions used: `supplier_procurement:view`, `supplier_procurement:create`, `supplier_procurement:receive` (`Fpc.Application/Common/Security/Permissions.cs` L138–143).

| # | Method | Route | Purpose | Action | Request DTO | Response DTO | Permission | Frontend caller |
|---|---|---|---|---|---|---|---|---|
| 1 | GET | `/catalogue` | Eligible catalogue page | `GetCatalogue` | `CatalogueFilterRequest` (query: Search, Category, SupplierId, PageNumber, PageSize) | `PagedResult<CatalogueItemDto>` | View | `useGetCatalogueQuery` |
| 2 | GET | `/catalogue/{productId}` | Single product detail with suppliers, batches, store availability | `GetCatalogueProduct` | — | `CatalogueProductDetailDto` | View | `useGetCatalogueProductQuery` (defined, currently unused by UI) |
| 3 | GET | `/next-po-number` | Preview next PO number | `GetNextPoNumber` | query `orderDate` | `NextPoNumberDto` | View | `useGetNextPoNumberQuery` |
| 4 | POST | `/purchase-orders/preview-tax` | Server-side line pricing and GST preview | `PreviewPurchaseOrderTax` | `PreviewPurchaseOrderTaxRequest` | `PurchaseOrderTaxPreviewDto` | Create | `usePreviewPurchaseOrderTaxQuery` |
| 5 | POST | `/purchase-orders` | Create PO (idempotent) | `CreatePurchaseOrder` | `CreatePurchaseOrderRequest` | `PurchaseOrderDetailDto` (201) | Create | `useCreatePurchaseOrderMutation` |
| 6 | GET | `/purchase-orders` | Paged PO list with filters | `GetPurchaseOrders` | `PurchaseOrderFilterRequest` | `PagedResult<PurchaseOrderListItemDto>` | View | `useGetPurchaseOrdersQuery` |
| 7 | GET | `/purchase-orders/summary` | KPIs with same filters | `GetPurchaseOrderSummary` | `PurchaseOrderFilterRequest` | `PurchaseOrderSummaryDto` | View | `useGetPurchaseOrderSummaryQuery` |
| 8 | GET | `/purchase-orders/{id}` | PO detail with lines and receipts | `GetPurchaseOrderById` | — | `PurchaseOrderDetailDto` | View | `useGetPurchaseOrderByIdQuery` (defined, unused by UI) |
| 9 | GET | `/purchase-orders/{id}/document` | PO document payload | `GetPurchaseOrderDocument` | — | `PurchaseOrderDocumentDto` | View | `useGetPurchaseOrderDocumentQuery` |
| 10 | GET | `/purchase-orders/{id}/receivable-lines` | Outstanding lines per PO | `GetReceivableLines` | — | `PurchaseOrderReceivableDto` | View | `useGetReceivableLinesQuery` |
| 11 | POST | `/purchase-orders/{id}/receipts` | Confirm goods receipt and post stock | `CreateGoodsReceipt` | `CreateGoodsReceiptRequest` | `GoodsReceiptResultDto` (201) | Receive | `useCreateGoodsReceiptMutation` |
| 12 | GET | `/purchase-orders/{id}/receipts` | List receipts of a PO | `GetGoodsReceipts` | — | `IReadOnlyList<GoodsReceiptDto>` | View | `useGetPurchaseOrderReceiptsQuery` (defined, unused; detail DTO already includes receipts) |
| 13 | GET | `/input-products` | Admin paged input products | `GetInputProducts` | `InputProductFilterRequest` | `PagedResult<InputProductDto>` | View | `useGetInputProductsQuery` |
| 14 | POST | `/input-products` | Create input product and SKU | `CreateInputProduct` | `CreateInputProductRequest` | `InputProductDto` (201) | Create | `useCreateInputProductMutation` |
| 15 | PUT | `/input-products/{id}` | Update input product | `UpdateInputProduct` | `UpdateInputProductRequest` | `InputProductDto` | Create | `useUpdateInputProductMutation` |
| 16 | POST | `/input-products/{id}/suppliers` | Link or update supplier offer | `LinkInputProductSupplier` | `LinkInputProductSupplierRequest` | `InputProductSupplierDto` (201) | Create | `useLinkInputProductSupplierMutation` |
| 17 | POST | `/input-products/{id}/batches` | Add or update batch | `AddInputProductBatch` | `AddInputProductBatchRequest` | `InputProductBatchDto` (201) | Create | `useAddInputProductBatchMutation` |
| 18 | DELETE | `/input-products/{id}/suppliers/{linkId}` | Soft-delete supplier link | `RemoveInputProductSupplier` | — | `ApiResponse` | Create | `useRemoveInputProductSupplierMutation` |
| 19 | DELETE | `/input-products/{id}/batches/{batchId}` | Soft-delete batch | `RemoveInputProductBatch` | — | `ApiResponse` | Create | `useRemoveInputProductBatchMutation` |

**Tenant scoping on every endpoint:** services call `RequireFpcId()` which reads `ITenantContext.FpcId`; if not resolved, it throws `ForbiddenException`. All queries also filter `FpcId == fpcId`, and DB RLS enforces the same. TsfAdmin holds only `supplier_procurement:view`, and only when an active FPC context exists (otherwise `RequireFpcId()` fails). The FPC pages are guarded to `FpcAdmin` in the frontend.

**Related non-procurement endpoints used by these screens:** `GET /api/v1/business-partners/suppliers` (active supplier list), `GET /api/v1/business-partners/suppliers/{id}`, `GET /api/v1/stores/{id}`, `GET /api/v1/procurement/eligible-warehouses`, `GET /api/v1/business-catalog` (via `useGetBusinessCatalogQuery`) for active commodities, and `GET/POST/PUT /api/v1/catalog/tax-configs...` (TSF Admin).

## B.5 Backend architecture

Layering: `Controller → Application contract/DTO → Infrastructure service → IFpcDbContext (EF Core) → PostgreSQL`. There is no separate repository layer; services use EF Core DbSets directly.

```mermaid
flowchart LR
  UI[React / RTK Query] -->|/api/v1/supplier-procurement| C[SupplierProcurementController]
  C --> A1[IInputCatalogueService]
  C --> A2[IPurchaseOrderService]
  C --> A3[IGoodsReceiptService]
  A1 --> S1[InputCatalogueService]
  A2 --> S2[PurchaseOrderService]
  A3 --> S3[GoodsReceiptService]
  S1 --> SEQ[INumberSequenceService]
  S1 --> TAX[ICommodityTaxService]
  S1 --> DB[(IFpcDbContext)]
  S2 --> SEQ
  S2 --> TAX
  S2 --> TX[TaxCalculationHelper]
  S2 --> DB
  S3 --> STK[IStockPostingService]
  S3 --> DB
  DB --> PG[(PostgreSQL)]
  TAX --> DB
  SEQ --> DB
  STK --> DB
```

DI registration: `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` L232–234 registers the three services scoped. `ICommodityTaxService` (L?) and `INumberSequenceService` / `IStockPostingService` are registered as shared engines; services also fall back to `new CommodityTaxService(...)` if the optional dependency is null.

### B.5.1 Catalogue execution sequence

`GET /catalogue` → `InputCatalogueService.GetCatalogueAsync` (L52):

1. `RequireFpcId()`.
2. Base query: `InputProducts` where `FpcId == fpcId && !IsDeleted && IsActive`, plus `SupplierLinks.Any(l => !l.IsDeleted && l.FpcId == fpcId && l.Supplier != null && !l.Supplier.IsDeleted && l.Supplier.FpcId == fpcId && l.Supplier.Status == Active)`.
3. Optional category filter (`Enum.TryParse` after removing spaces), search (`Name` or `Sku` lower contains), supplier filter.
4. `CountAsync`, then page with `OrderBy(Name)`, `Include(Commodity)`, `Include(SupplierLinks.Supplier.BusinessPartner)`, `Include(Batches)`.
5. Resolve GST for all `CommodityId` on **today** (`FinancialYearHelper.GetIndianToday()`) via `CommodityTaxService.ResolveEffectiveRatesAsync`.
6. Load FPC for its GSTIN/state.
7. For each product: filter valid links, order by `IsPreferred DESC, UnitPrice ASC`, pick the link (or the supplier filter’s link); skip product if no link. Valid batches = `!IsDeleted && (ExpiryDate == null || ExpiryDate >= today)`, ordered by expiry then batch number. `available = sum(AvailableQuantity)`; `batchNumber`/`expiryDate` = first batch.
8. Supply type is resolved from the chosen supplier’s BusinessPartner GSTIN/state and the FPC’s GSTIN/state with `taxConfigured: false` (so missing state data falls back to `IntraState` instead of erroring).
9. `effectiveRate` = 0 when tax not configured; IGST when InterState; else `Cgst + Sgst`.
10. Return `PagedResult<CatalogueItemDto>`. The DTO also carries CGST/SGST/IGST rates and `SupplyType`.

Note: `AvailableQuantity` here is **batch quantity only**. `InventoryStockBalances` is read only in `GetCatalogueProductAsync`, not in the catalogue list.

`GetInputProductsAsync` uses the same shape for the admin list, without the active-supplier-link requirement; it includes inactive products and resolves tax on today.

### B.5.2 Input product create/update

`CreateInputProductAsync` (L≈289):

1. Validate commodity: exists, `!IsDeleted`, `IsActive`, and `ItemKind` is `INPUT_SUPPLY` or `SERVICE_EQUIPMENT` (this validation exists now, contrary to older plan documents).
2. Parse category, trim name/pack/unit, normalize unit lower-case.
3. Duplicate check: same FPC + commodity + name + pack + unit (case-insensitive) → `ConflictException("INPUT_PRODUCT_DUPLICATE_VARIANT")`.
4. In a transaction (with execution strategy): allocate SKU `INP-<FY>-####` via `INumberSequenceService.NextFormattedNumberAsync(fpcId, "INPUT_PRODUCT_SKU", "INP", fy)`, insert `InputProduct`, add audit `InputProductCreated`, save, commit, return `GetInputProductDtoAsync` with tax resolved for today.

`UpdateInputProductAsync`: finds tenant product; validates commodity; if commodity changes calls `EnsureCommodityMutableAsync` which throws `INPUT_PRODUCT_COMMODITY_LOCKED` when purchase order lines or input stock ledger exist; duplicate check; updates fields and `IsActive`; audit `InputProductUpdated`. SKU is not changed.

`LinkSupplierAsync`: product in tenant; `UnitPrice > 0`; supplier in same FPC and Active. Loads all non-deleted links for the product. If `IsPreferred`, clears other flags. Upserts by supplier; defaults SKU to product SKU; rounds price to 4 decimals; forces link preferred if no other link is preferred; audit. Note: unique DB index is on `(FpcId, InputProductId, SupplierId)` filtered `is_deleted = false`; the code reuses a non-deleted link rather than inserting a duplicate.

`AddBatchAsync`: product in tenant; batch number required ≤ 80; quantity ≥ 0. Upserts by lower-case batch number on the product; updates expiry and quantity rounded to 3 decimals; audit. There is no separate PUT batch endpoint.

`Remove*Async`: soft delete (`IsDeleted = true`, `DeletedAtUtc`, `DeletedByUserId`, reason) + audit.

### B.5.3 Purchase order create sequence

`CreatePurchaseOrderAsync` (L≈104):

1. `RequireFpcId()`; trim/validate `IdempotencyKey` ≤ 120.
2. `CreateExecutionStrategy().ExecuteAsync` → begin transaction.
3. If relational and key present: `pg_advisory_xact_lock(ComputeLockKey("po-create-idem:{fpcId}:{key}"))`.
4. If key present: look for existing non-deleted PO in this FPC with the same key; if found, commit transaction and return `MapDetail(existing)` (replay).
5. `ValidateDates(orderDate, expectedDeliveryDate)`.
6. Validate remarks ≤ 500.
7. `ComputeOrderTaxSnapshotAsync(trackEntitiesForWrite: true)`:
   - lines non-empty, ≤ 100, no duplicate `InputProductId`;
   - supplier belongs to FPC, not deleted, `Status == Active`;
   - store belongs to FPC, not deleted, `Status == Active && StoreType == Warehouse`;
   - load products in FPC (includes Commodity); load supplier links for the selected supplier and products; pick link per product ordered by `IsPreferred DESC`;
   - resolve tax for all commodity IDs **effective on `request.OrderDate`**;
   - resolve supply type using supplier BusinessPartner GSTIN/state vs store state (fallback FPC state) via `TaxCalculationHelper.ResolveSupplyType`; if tax is configured and state data is missing, throws `ValidationException("PlaceOfSupply", ...)`;
   - per line: quantity > 0; product exists, active; unit matches product unit if supplied; supplier link exists; link price > 0; round quantity to 3 decimals; unconfigured tax → `Unconfigured` and `unconfiguredTax = true`; `TaxCalculationHelper.ComputeLineTax`; accumulate.
   - round subtotal, Gst, grand total to 2 decimals `AwayFromZero`.
8. `fy = FinancialYearHelper.GetFinancialYearCode(request.OrderDate)`.
9. `poNumber = _numberSequenceService.NextFormattedNumberAsync(fpcId, "PURCHASE_ORDER", "PO", fy)`. This acquires its own advisory lock and increments `fpc_document_sequences` inside the same transaction.
10. Build `PurchaseOrder` with supplier/store snapshots, totals, words, `PendingDelivery`, idempotency key; add lines with product/commodity snapshots and tax fields; add `AuditLog` action `PurchaseOrderCreated`; `SaveChangesAsync`; commit; return `GetPurchaseOrderByIdAsync(order.Id)`.

On any exception: rollback and rethrow.

`PreviewTaxAsync` runs the same `ComputeOrderTaxSnapshotAsync` with `trackEntitiesForWrite: false` and returns the preview DTO. It never writes.

### B.5.4 Goods receipt sequence

`GoodsReceiptService.CreateReceiptAsync` (L≈40):

1. `RequireFpcId()`; validate idempotency key ≤ 120.
2. Execution strategy + transaction.
3. Relational: `pg_advisory_xact_lock(ComputeLockKey("po-receipt:{fpcId}:{poId}"))`.
4. If key present: load existing receipt by `(fpcId, idempotencyKey)`; if found, commit and return `BuildReplayResult`.
5. Load PO with lines, tenant scoped; if `Cancelled` → `ConflictException("PO_CANCELLED")`.
6. Validate challan: non-empty trimmed, ≤ 64; case-insensitive duplicate challan check on same PO (`DeliveryChallanNumber.ToLower() == challan.ToLower()`); officer ≤ 150; notes ≤ 500; lines non-empty, no duplicate line IDs.
7. For each request line: must belong to the PO; `ReceivingNow > 0`; round to 3; `remaining = round(Quantity - ReceivedQuantity, 3)`; reject if `receivingNow > remaining`; update `poLine.ReceivedQuantity`; create `GoodsReceiptLine` with unit copied from PO line (`BatchNumber` is left null).
8. Add receipt, set `order.Status = ResolveStatus(order.Lines)`:
   - all lines received ≥ ordered → `Received`
   - any line received > 0 → `PartiallyReceived`
   - else `PendingDelivery`
9. Add audit `GoodsReceiptConfirmed`; `SaveChangesAsync`.
10. Load product commodity IDs; for each receipt line call `IStockPostingService.PostInwardAsync` with `StockDomain.Input`, store = PO store, item = input product, unit lower-case, `baseKg = receivedNow` only when unit == "kg" else 0, reference `GOODS_RECEIPT`, referenceId = receipt.Id, lineId = receiptLine.Id.
11. Commit. Return `GoodsReceiptResultDto` with lines, new status, `StockUpdated = inventoryEvents > 0`, `InventoryEventCount`.

The stock posting and receipt save share one transaction. If posting fails, the whole receipt rolls back.

`GetReceiptsAsync` returns receipts ordered newest first.

### B.5.5 GetReceivableLines and PO listing/document

- `GetReceivableLinesAsync`: PO in tenant; if Cancelled returns empty list; otherwise lines where `Quantity - ReceivedQuantity > 0`, ordered by `DisplayOrder`, remaining rounded to 3.
- `GetPurchaseOrdersAsync`: filters status (Enum.TryParse), supplier, store, from/to OrderDate, search (`PoNumber`, supplier name/code, store name, any line product name, all lower-case contains); order `OrderDate DESC, CreatedAtUtc DESC`; `HasOutstanding = Lines.Any(ReceivedQuantity < Quantity)`.
- `GetSummaryAsync`: loads filtered `{Status, GrandTotalAmount}` and computes totals in memory.
- `GetPurchaseOrderByIdAsync` / `GetDocumentAsync`: load PO with lines and receipts (`ThenInclude` receipt lines and PO line); `GetDocumentAsync` also builds `FpcLetterheadDto` from the FPC record. `MapDetail` maps everything, including remaining quantity rounded to 3.
- Note in `MapDetail`: the store DTO’s `Location` and `Address` are both filled from `StoreAddressSnapshot`.

## B.6 PostgreSQL database architecture

Schema confirmed in `fpc_management_dev` on 17 Dec 2026 (read-only). Migration history for this feature:

| Migration | What it added |
|---|---|
| `20261201113548_AddStrictMasterCatalogAndFpcSelections` | Master catalog/commodity selection work (predates this feature) |
| `20261208123301_AddMultiStoreTablesAndRls` | `stores` |
| `20261209070022_AddBusinessPartnerBuyerSupplierTables` | `business_partners`, `suppliers` |
| `20261214112153_AddProduceProcurementAndFarmerFinance` | `fpc_document_sequences`, `commodity_tax_configs`, `inventory_stock_balances`, `inventory_stock_ledger` (shared engines) |
| `20261216053020_AddSupplierProcurementAndInputStock` | `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`; RLS policies on those 7 tables; relaxed `inventory_stock_ledger` check constraint to allow `base_quantity_kg >= 0` with `entered_quantity > 0` |
| `20261216113903_AddSeparateGstComponents` | CGST / SGST / IGST columns on tax config and PO/sales lines |
| `20261216125624_AddCommodityIdentitySnapshotsAndCrossFpcIndexes` | Commodity code/name snapshots on PO lines and cross-FPC indexes |

### B.6.1 Table summary

| Table | Purpose | Key columns / constraints | Tenant/RLS | Used by |
|---|---|---|---|---|
| `commodities` | Global master of commodities (134 rows) | PK `id`; `code`, `display_name`, `item_kind`, `is_active`, `is_deleted` | Global, **no RLS** | Catalogue, input product validation, tax config |
| `commodity_tax_configs` | Global GST rates per commodity with effective dates | PK `id`; `commodity_id` FK; `cgst_rate_percent`, `sgst_rate_percent`, `igst_rate_percent`, `gst_rate_percent`; `effective_from_date`, `effective_to_date`, `is_active` | Global, **no RLS** | Tax resolution on catalogue, Manage, preview, PO create, TSF config |
| `suppliers` | FPC supplier record | PK `id`; `fpc_id`, `business_partner_id`, `supplier_code`, `supplier_category`, `payment_terms_days`, `status` | RLS forced | Catalogue eligibility, link validation, PO create |
| `business_partners` | Supplier/buyer identity | PK `id`; `fpc_id`, `business_name`, `gstin`, `state`, `state_code`, address fields, `status` | RLS forced | Supplier snapshot, supply type |
| `input_products` | FPC-specific input product | PK `id`; `fpc_id`, `commodity_id` FK, `name`, `category`, `pack_description`, `unit`, `sku`, `is_active`; unique `(fpc_id, sku)` where not deleted; index `(commodity_id, fpc_id, is_active)` | RLS forced | Catalogue, Manage, PO create |
| `input_product_suppliers` | Supplier offer and price for a product | PK `id`; `fpc_id`, `input_product_id` FK, `supplier_id` FK, `supplier_sku`, `unit_price numeric(18,4) > 0`, `is_preferred`; unique `(fpc_id, input_product_id, supplier_id)` where not deleted | RLS forced | Catalogue price/supplier, Manage, PO create price |
| `input_product_batches` | Batch and available quantity | PK `id`; `fpc_id`, `input_product_id` FK, `batch_number`, `expiry_date`, `available_quantity numeric(18,3) >= 0`; unique `(fpc_id, input_product_id, batch_number)` where not deleted | RLS forced | Catalogue availability, Manage |
| `stores` | FPC stores (Retail/Warehouse etc.) | PK `id`; `fpc_id`, `store_code`, `store_name`, `store_type`, `status`, state fields | RLS forced | Checkout destination validation and snapshot |
| `fpc_document_sequences` | Number sequences per FPC, document type, financial year | PK `(fpc_id, document_type, financial_year)` (composite); `last_number` | RLS forced | PO numbers, input product SKUs |
| `purchase_orders` | Header of each PO | PK `id`; `fpc_id`, `po_number`, `financial_year`, `supplier_id`, `store_id`, status, supplier/store snapshot columns, totals, `grand_total_in_words`, `remarks`, `has_unconfigured_tax_warning`, `idempotency_key`; unique `(fpc_id, po_number)`; check constraint dates and non-negative totals; index `(fpc_id, idempotency_key)` | RLS forced | Create/list/summary/detail/document |
| `purchase_order_lines` | PO lines with tax and received quantity | PK `id`; `fpc_id`, `purchase_order_id` FK cascade, `input_product_id` FK, `commodity_id` FK, product/commodity/category/pack snapshots, quantity, unit, unit price, GST rate, CGST/SGST/IGST rates and amounts, taxable/GST/line total, received quantity, display order; check `quantity > 0`, `unit_price > 0`, `0 <= received_quantity <= quantity` | RLS forced | Create/detail/receiving |
| `goods_receipts` | Goods receipt header | PK `id`; `fpc_id`, `purchase_order_id` FK restrict, `supplier_id`, `store_id`, `delivery_challan_number`, `receiving_officer`, `inspection_notes`, `received_at_utc`, `received_by_user_id`, `idempotency_key`; unique `(fpc_id, purchase_order_id, delivery_challan_number)` where not deleted | RLS forced | Receiving/list receipts |
| `goods_receipt_lines` | Received quantities per PO line | PK `id`; `fpc_id`, `goods_receipt_id` FK cascade, `purchase_order_line_id` FK restrict, `received_quantity > 0`, `unit`, `batch_number` (nullable) | RLS forced | Receiving/stock posting/receipt display |
| `inventory_stock_ledger` | Every stock movement | PK `id`; `fpc_id`, `store_id`, `stock_domain`, `item_ref_id`, `commodity_id`, `unit`, `entered_quantity`, `entered_unit`, `base_quantity_kg`, `movement_type`, `reference_type`, `reference_id`, `line_id`, `posted_by_user_id` | RLS forced | Stock inward on receipt |
| `inventory_stock_balances` | Running stock per store/item/unit | PK `id`; `fpc_id`, `store_id`, `stock_domain`, `item_ref_id`, `commodity_id`, `unit`, `on_hand_quantity`, `reserved_quantity` | RLS forced | Stock balance on receipt; product detail store availability |

### B.6.2 Relationship diagram

```mermaid
erDiagram
  FPCS ||--o{ INPUT_PRODUCTS : "fpc_id"
  COMMODITIES ||--o{ INPUT_PRODUCTS : "commodity_id"
  COMMODITIES ||--o{ COMMODITY_TAX_CONFIGS : "commodity_id"
  INPUT_PRODUCTS ||--o{ INPUT_PRODUCT_SUPPLIERS : "input_product_id"
  SUPPLIERS ||--o{ INPUT_PRODUCT_SUPPLIERS : "supplier_id"
  BUSINESS_PARTNERS ||--|| SUPPLIERS : "business_partner_id"
  INPUT_PRODUCTS ||--o{ INPUT_PRODUCT_BATCHES : "input_product_id"
  FPCS ||--o{ PURCHASE_ORDERS : "fpc_id"
  SUPPLIERS ||--o{ PURCHASE_ORDERS : "supplier_id"
  STORES ||--o{ PURCHASE_ORDERS : "store_id"
  PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_LINES : "purchase_order_id"
  INPUT_PRODUCTS ||--o{ PURCHASE_ORDER_LINES : "input_product_id"
  COMMODITIES ||--o{ PURCHASE_ORDER_LINES : "commodity_id"
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : "purchase_order_id"
  GOODS_RECEIPTS ||--o{ GOODS_RECEIPT_LINES : "goods_receipt_id"
  PURCHASE_ORDER_LINES ||--o{ GOODS_RECEIPT_LINES : "purchase_order_line_id"
  GOODS_RECEIPTS ||--o{ INVENTORY_STOCK_LEDGER : "reference_id (GOODS_RECEIPT)"
  INVENTORY_STOCK_BALANCES }o--|| STORES : "store_id"
  FPCS ||--o{ FPC_DOCUMENT_SEQUENCES : "fpc_id"
```

### B.6.3 RLS policy

For the 7 new tables, migration `20261216053020` runs:

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table> FORCE ROW LEVEL SECURITY;
CREATE POLICY fpc_tenant_isolation_policy ON <table>
  FOR ALL
  USING (
    fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid
    OR current_setting('app.is_tsf_admin', true) = 'true'
  )
  WITH CHECK (
    fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid
  );
```

Verified live: all 15 inspected tables except `commodities` and `commodity_tax_configs` have `relrowsecurity = true` and `relforcerowsecurity = true`. Session values are stamped by `TenantSessionDbConnectionInterceptor`; `fpc_id` always comes from server-side tenant context, never from the request body.

## B.7 Commodity and supplier data flow

```mermaid
flowchart LR
  TSF[TSF Admin] --> GC[Global commodities]
  TSF --> TAX[commodity_tax_configs]
  GC --> IP[FPC input_products]
  TAX -. by commodity_id .-> IP
  FPC[FPC Admin] --> IP
  FPC --> LINK[input_product_suppliers]
  FPC --> BAT[input_product_batches]
  SUP[FPC suppliers + business_partners] --> LINK
  IP --> CAT[Catalogue API]
  LINK --> CAT
  BAT --> CAT
  GC --> CAT
  TAX --> CAT
  CAT --> CARD[ProductCard]
  CARD --> CART[Redux cart]
  CART --> CO[Checkout + preview-tax]
  CO --> PO[purchase_orders + lines snapshots]
  PO --> REC[Goods receipt]
  REC --> LED[inventory_stock_ledger]
  REC --> BAL[inventory_stock_balances]
```

- One global commodity can be used by many FPCs. Each FPC creates its own `input_products` row with its own name, pack, unit and SKU. `input_product_suppliers`, `input_product_batches` and POs are all tenant-owned through `fpc_id`.
- Supplier-specific price is stored on `input_product_suppliers.unit_price`. The catalogue selects the preferred link first, then lowest price. Checkout recalculates with the **selected supplier’s** link, so choosing a different supplier can change both price and eligibility.
- The supplier SKU defaults to the FPC product SKU if not entered; it is informational only and is not printed on the PO document (the PO document prints product name/pack, not supplier SKU).
- A PO line snapshots product/commodity/category/pack, price and tax at creation time, so later master data changes do not alter an old order.

## B.8 GST technical flow

```mermaid
flowchart TD
  A[TSF Admin: TaxConfigModal] -->|POST/PUT /catalog/tax-configs| B[CommodityTaxService.Create/UpdateAsync]
  B --> C[(commodity_tax_configs)]
  C --> D[ResolveEffectiveRatesAsync commodityIds, date]
  D --> E[Catalogue API: date=today]
  D --> F[PreviewTax / CreatePO: date=orderDate]
  E --> G[CatalogueItemDto: GstConfigured, rates, SupplyType, GstPercentage]
  G --> H[ProductCard GST chip]
  H --> I[Cart totals client-side]
  I --> J[Checkout preview-tax]
  F --> J
  J --> K[PurchaseOrderService.CreatePurchaseOrderAsync]
  K --> L[(purchase_orders + purchase_order_lines snapshots)]
```

- **Configuration entity:** `CommodityTaxConfig` (`commodity_tax_configs`) has CGST/SGST/IGST and combined `GstRatePercent`. On create/update, `combined = cgst + sgst > 0 ? cgst + sgst : igst`.
- **Effective-date resolution (`CommodityTaxService.ResolveEffectiveRatesAsync`):** filters `IsActive`, commodity in IDs, `EffectiveFromDate <= effectiveDate`, `(EffectiveToDate == null || EffectiveToDate >= effectiveDate)`, orders by `EffectiveFromDate DESC, CreatedAtUtc DESC`, takes the first per commodity. Legacy fallback: if all component rates are 0 but `GstRatePercent > 0`, it splits into CGST = half, SGST = remainder, IGST = full.
- **Overlap protection:** `EnsureNoOverlapAsync` rejects an active row whose effective range overlaps another active row for the same commodity, protected by advisory lock `tax-config:{commodityId}` and transaction.
- **Supply type:** `TaxCalculationHelper.ResolveSupplyType` builds keys from GSTIN first 2 digits (`GST:xx`), else LGD state code (`LGD:xx`), else upper-case state name (`NAME:...`). Origin = supplier BusinessPartner; destination = store state (fallback FPC). Same key → IntraState, different → InterState. When tax is configured and either key is missing, it throws `ValidationException("PlaceOfSupply")`.
- **Line tax:** `Taxable = round(qty * unitPrice, 2, AwayFromZero)`. IntraState: `CgstAmount = round(Taxable * cgstRate/100, 2)`, same for SGST. InterState: `IgstAmount = round(Taxable * igstRate/100, 2)`. `TotalGst = round(cgst + sgst + igst, 2)`, `LineTotal = round(Taxable + TotalGst, 2)`. If not configured, all tax is 0 and line total = taxable.
- **Frontend/backend agreement:** the frontend `computeLineTaxBreakdown` mirrors this with `Math.round(x*100)/100`, and the cart uses catalogue component rates and supply type. At checkout the screen replaces cart lines and totals with `preview-tax` output. On submit the backend recomputes again and is authoritative; it does **not** trust any client totals or rates (the request only sends product, quantity and unit).
- **Snapshot:** PO header stores Subtotal/Gst/GrandTotal and words; each line stores `GstRatePercent` (combined applied rate), CGST/SGST/IGST rate and amount, taxable, GST and line total. `HasUnconfiguredTaxWarning` is stored on the header.
- **Future transactions:** because resolution uses the order date and snapshot is per order, changing or adding tax configs affects only new orders or previews for that date; saved POs keep old values.
- **Interface mismatch to note:** `CatalogueItemDto.GstConfigured` with no config returns 0% and `GstPercentage = 0`. The UI warning text says “recorded with 0% GST until configured”. The TSF configuration UI writes CGST/SGST/IGST. Also, `GetCatalogueAsync` resolves supply type with `taxConfigured: false` for display, while PO creation passes the real value; this only matters when state data is missing. In the current data, supplier GSTIN prefixes (`29...`) do not match the state names (`Odisha`/`Jharkhand`), so all supplies appear as IGST.

## B.9 Purchase Order number generation

- **Preview:** `GET /next-po-number?orderDate=` → `PurchaseOrderService.GetNextPoNumberAsync`. Computes FY from `orderDate` (or Indian today), reads `fpc_document_sequences` for `(fpcId, "PURCHASE_ORDER", fy)` with `AsNoTracking`, returns `PO-{fy}-{(LastNumber ?? 0) + 1:D4}`. It does **not** lock and does **not** write, so it never consumes a number. Two users can see the same preview.
- **Allocation:** `NumberSequenceService.NextFormattedNumberAsync(fpcId, "PURCHASE_ORDER", "PO", fy)`:
  1. Computes lock key `SHA256("seq:{fpcId:N}:{documentType}:{fy}")` and runs `SELECT pg_advisory_xact_lock(key)` inside the caller’s transaction;
  2. Loads or creates the sequence row (`LastNumber = 1` when creating);
  3. Increments `LastNumber`, updates `UpdatedAtUtc`, saves;
  4. Returns `PO-{fy}-{LastNumber:D4}`.
- **Concurrency:** the advisory lock serializes concurrent creates for the same FPC, document type and FY. Unique index `uq_purchase_orders_fpc_number` prevents duplicates. If the transaction rolls back, the sequence increment rolls back too (no gap for failed orders). A committed order can leave a gap only if a later transaction rolls back after committing the sequence separately — here both are in one transaction, so the sequence matches committed orders.
- **Financial year:** `FinancialYearHelper.GetFinancialYearCode(date)`; actual helper file not re-read in this pass. In current data the FY code is `2026` for December 2026, shown in numbers `PO-2026-0001` and SKU `INP-2026-0001`. (Observed value; confirm helper for April–March rollover before relying on the exact cut-off.)
- **Input product SKU:** same service, document type `INPUT_PRODUCT_SKU`, prefix `INP`. Sequence is separate. In current data `INPUT_PRODUCT_SKU` last_number is 5 for FPC `01a2541a...` and 1 for FPC `01a25e27...`.
- **Current data:** `PURCHASE_ORDER` for FPC `01a2541a...`, FY `2026`, `last_number = 5`, with 5 POs `PO-2026-0001` to `PO-2026-0005`.

## B.10 Cart and PO submission

- **Cart item identity:** `productId` (input product GUID) is the key. Duplicate adds merge and update price/GST/supplier fields from the incoming payload. Quantity is clamped to `floor(availableQuantity)` (whole units only). Available ≤ 0 is ignored.
- **Supplier selection:** default is `cart.items[0].supplierId` (the catalogue’s preferred supplier); the user can change it. All cart products must be offered by the chosen supplier for commit to succeed. There is no cross-cart supplier grouping: the whole cart becomes one PO for one supplier and one warehouse.
- **Price resolution:** server resolves the link for `(selected supplier, product)` and uses `UnitPrice`; frontend price/tax shown in checkout comes from `preview-tax`. The client sends only `inputProductId`, `quantity`, `unit`.
- **Quantity validation:** client: > 0, integer stepper, ≤ batch availability at catalogue time; server: > 0 and rounded to 3 decimals, dedupe products, ≤ 100 lines. Server does **not** check batch availability or stock.
- **Units:** server checks the optional `unit` matches `product.Unit` case-insensitively; stored unit is `product.Unit`.
- **Idempotency:** checkout generates one UUID per page mount with `createIdempotencyKey()` and sends it in every submit attempt. Server locks `po-create-idem:{fpcId}:{key}`, returns the existing PO if the key was already used. A page reload generates a new key, so a reload after an uncertain network failure can create a duplicate order; there is no “find by key” endpoint for recovery.
- **Transaction lifecycle:** execution strategy → transaction → advisory lock → idempotency check → validation/tax → sequence increment → insert order/lines/audit → `SaveChanges` → commit → return detail. Any failure rolls back all writes, including the numbering increment.
- **Audit log:** `purchase_orders` record id, action `PurchaseOrderCreated`, JSON `{ PoNumber, GrandTotalAmount, Status, SupplierId, StoreId, lineCount }`, `FpcId`, `UserId`, `CorrelationId`.
- **Double submit / failure:** the submit button has `loading` and a guard `if (isCreating) return`. If the request succeeds, the cart is cleared and the user navigates to the detail page. If it fails, the error alert is shown and the cart stays.
- **What happens halfway:** the single DB transaction prevents partial orders and partial lines. Number sequence increment is inside the transaction.

## B.11 Goods receipt and inventory integration

```mermaid
sequenceDiagram
  participant UI as ReceiveGoodsModal
  participant API as SupplierProcurementController
  participant GR as GoodsReceiptService
  participant PO as PurchaseOrders/Lines
  participant STK as StockPostingService
  participant L as inventory_stock_ledger
  participant B as inventory_stock_balances
  UI->>API: GET /purchase-orders/{id}/receivable-lines
  API->>GR: GetReceivableLines (service in PO service)
  UI->>API: POST /purchase-orders/{id}/receipts (idempotencyKey, lines)
  API->>GR: CreateReceiptAsync
  GR->>GR: Begin tx + advisory lock po-receipt:{fpc}:{po}
  GR->>GR: Idempotency replay check
  GR->>PO: Validate PO, remaining, challan unique, create receipt
  GR->>PO: Update line ReceivedQuantity and PO Status
  GR->>GR: SaveChanges + AuditLog
  GR->>STK: PostInwardAsync per line (StockDomain.Input, GOODS_RECEIPT)
  STK->>L: Insert ledger row Inward
  STK->>B: Increment (or create) balance for store/item/unit
  GR->>GR: Commit tx
  GR-->>UI: GoodsReceiptResultDto
```

- Received quantity validation: server compares against `Quantity - ReceivedQuantity` rounded to 3 decimals; duplicate PO line IDs rejected; duplicate challan per PO rejected case-insensitively and by unique index.
- Partial receipts: each receipt adds received quantity. `ResolveStatus` sets Partially Received when some but not all quantity is received, Received when all lines are fully received.
- Units preserved: receipt line unit = PO line unit. Stock posting lower-cases the unit; for unit `kg`, `base_quantity_kg = receivedNow`; for other units (`bag`, `litre`, `unit`, `nos`, `kit`, `pack`) `base_quantity_kg = 0`. The check constraint was relaxed to allow that.
- Stock posting idempotency: `PostInwardAsync` takes advisory lock `stock:{fpc}:{store}:{domain}:{item}`, checks for an existing ledger row with same `(FpcId, ReferenceType, ReferenceId, LineId, MovementType=Inward)`; if found, it returns without posting again. Otherwise it upserts the balance by `(FpcId, StoreId, StockDomain, ItemRefId, Unit)` and inserts the ledger row.
- PO status update and stock posting are in the same DB transaction, and each `PostInwardAsync` calls `SaveChangesAsync` (same DbContext).
- **Why PO creation does not increase stock:** `CreatePurchaseOrderAsync` writes only to `purchase_orders`, `purchase_order_lines`, `audit_logs` and `fpc_document_sequences`. It never calls `IStockPostingService` and never writes balances. Inbound stock is posted only by `GoodsReceiptService`.
- **Batch availability is separate:** `GoodsReceiptService` does not call `InputCatalogueService.AddBatchAsync` or touch `input_product_batches`. `input_product_batches` changes only through Manage Catalogue. `GetCatalogueAsync` uses batches, not `inventory_stock_balances`; only `GetCatalogueProductAsync` exposes store availability from balances.

## B.12 Authorization and multi-tenant security

- **Authentication:** JWT bearer; `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` at controller class. Anonymous request test returned 401.
- **Permission checks:** `RequirePermissionAttribute` maps to policy `Perm:{permission}`; `PermissionAuthorizationPolicyProvider` creates the policy dynamically; `PermissionAuthorizationHandler` verifies the claim and re-checks live role permissions from the database/cache (`auth:live_role_perms:{userId}:{role}:{fpcId}`). For an `FpcAdmin`, the live tenant must be resolved and must match the `active_fpc_id` claim, else authorization fails.
- **Roles:** `DbInitializer.GetCanonicalSystemRoles()` gives FpcAdmin `supplier_procurement:view`, `:create`, `:receive`; TsfAdmin gets only `supplier_procurement:view` (plus other read permissions). `AuthHelpers.ResolveActiveAccess` also gives TsfAdmin `SupplierProcurement.View` and no tenant membership. `Permissions.IsFpcAdminOnlyPermission` includes `SupplierProcurement.Create` and `.Receive`, but not `.View`.
- **Controller policy per endpoint:** GETs → `View`; input-product mutations, supplier link, batch, preview-tax, create PO → `Create`; create receipt → `Receive`.
- **Tenant resolution:** `TenantResolutionMiddleware` resolves FpcAdmin’s FPC from active server-side membership (`ResolveAssignedTenantAsync`) and ignores client-supplied IDs. For TsfAdmin it sets `TsfAdmin`; it sets tenant from route `fpcId`, `[AllowCrossTenant]`, or active FPC in the token/session. For supplier-procurement services to work, `ITenantContext` must be resolved with an FPC, because every service calls `RequireFpcId()`.
- **FPC ownership checks:** all service queries include `p.FpcId == fpcId` (and updated/deleted checks); foreign IDs return 404 (`EntityNotFoundException`) or 403 (`ForbiddenException` when tenant unresolved), consistent with the controller.
- **RLS:** forced on all tenant tables; `USING` allows current FPC or TSF admin, `WITH CHECK` requires current FPC, so even a TSF admin cannot insert a row for a different FPC without setting the tenant context. Session settings are stamped by `TenantSessionDbConnectionInterceptor` with `set_config(..., true)` (transaction-local) on transaction start. Manual verification confirmed policies on all 10 inspected tenant tables.
- **Global tables:** `commodities` and `commodity_tax_configs` have no RLS because they are platform-wide; tax config writes are restricted to TSF Admin endpoints elsewhere, not by this controller.
- **Audit logging:** `audit_logs` rows are created for product create/update, supplier link/remove, batch save/remove, PO create, goods receipt, tax config create/update/status. `FpcId` is current tenant (or `Guid.Empty` for global tax config). `CorrelationId` comes from `ICurrentUserService.CorrelationId`.
- **Frontend guard:** all five pages are inside `RoleGuard allowedRoles={['FpcAdmin']}`. TsfAdmin can reach `/fpc` layout but is redirected on these child routes.

## B.13 Error handling, logging, caching, validation, background processing

- **Validation:** server uses `ValidationException` with a field key and message; global exception middleware returns RFC 7807 `ProblemDetailsResponse` with `status`, `title`, `detail`, `errorCode`, `errors`, `correlationId`, `timestampUtc`. Client shows the first field error or message via `extractApiErrorMessage`. Client-side zod validation runs before submit, but the server always re-validates (including seller/store eligibility, commodity kind, unit, price, supplier link, duplicate variant, tax state).
- **Global exception mapping (`GlobalExceptionMiddleware`):** `ValidationException` 400; `UnauthorizedException` 401; `ForbiddenException`/`CrossTenantViolationException` 403; `EntityNotFoundException` 404; `ConflictException` 409; `DbUpdateConcurrencyException` 409; Postgres unique violation `23505` → 409; FK violation `23503` → 409; other Postgres/DB errors → 500 with sanitized message; unhandled → 500. Authorization failures are written by `ProblemDetailsAuthorizationMiddlewareResultHandler` as 403 ProblemDetails.
- **Correlation IDs:** `CorrelationIdMiddleware` assigns a correlation id to `HttpContext.Items["CorrelationId"]`; controllers return it in `ApiResponse`; audit logs and middleware errors include it. Use it to search logs.
- **Logging:** Serilog configured in API; development level includes EF Core SQL command logging at Information. Validation/conflict/not-found are logged at Warning/Information; unexpected errors at Error. Domain events are in `audit_logs`.
- **Transaction rollback:** PO create and goods receipt use `BeginTransactionAsync` with catch → `RollbackAsync`, so a failed stock posting leaves no receipt, no received quantity change, no status change.
- **Concurrency failures:** row-version (`xmin` mapped as `ConcurrencyToken`) on entities can raise `DbUpdateConcurrencyException`, mapped to 409. Number/tax-config/receipt/stock races are prevented with `pg_advisory_xact_lock`.
- **Cache failures:** Supplier Procurement services do not use `ICacheService`; RTK Query caches client-side. Permission handler reads live permissions from cache if present, otherwise DB. Valkey is configured (`ConnectionStrings:Valkey`, `docker-compose.valkey.yml`) but not part of these endpoints. If a cache call fails in auth, behaviour depends on the shared cache implementation (not inspected here).
- **Frontend error display:** inline `Alert` (danger) in modals and checkout, catalogue error alert with Retry, PO table error state, document page error with Retry and Back, receipt modal error with Retry. `emitGlobalNotification` on receipt success.
- **Retry behaviour:** no automatic HTTP retry in RTK Query for these mutations. `lazyWithRetry` is used for route-level dynamic import retry. Buttons guard against double-click. On 401, the shared base query/auth layer handles the session (not re-read in this pass).
- **Background processing:** none for Supplier Procurement. Every operation is synchronous in the request. `BackgroundJobs` in the API exists for other features (email/invalidation outbox) and is not used here.
- **Diagnosis quick steps:** (1) note HTTP status and `correlationId`; (2) check API log around that correlation id; (3) check `audit_logs` for the action and record id; (4) for a PO, query `purchase_orders`/`purchase_order_lines`; (5) for receipt, check `goods_receipts`, `goods_receipt_lines`, `inventory_stock_ledger` (`reference_type = 'GOODS_RECEIPT'`, `reference_id = receipt id`), and `inventory_stock_balances`; (6) for catalogue issues, check `input_products.is_active`, `input_product_suppliers` (not deleted, supplier active), `input_product_batches` (not deleted and not expired), and `commodity_tax_configs` active on the date.

## B.14 One complete example – Paddy through the system

### B.14.1 Real records from `fpc_management_dev` (it is one FPC that appears in both the first and second datasets)

FPC: `Testing_Flow_Reworked files`, id `01a2541a-0088-7e29-9b42-ad2771579b13`, state `Jharkhand`, state_code null, GSTIN `21AABCK6954F1Z5`. (GSTIN prefix 21 = Odisha in GST coding, but the DB state is Jharkhand. This mismatch affects the tax result.)

1. **Global Commodity:** `PADDY_SEED`, display `Paddy Seed`, item_kind `INPUT_SUPPLY`, id `01a2318f-5c81-776b-a9b8-f6523b254a0a`.
2. **FPC input product:** `Paddy`, id `01a27eac-ad67-7fa5-a63c-313bcdd26eef`, SKU `INP-2026-0002`, category `Seeds`, unit `kg`, pack description (shown in UI; DB column not printed here), active true, commodity_id above. Created sequence `INPUT_PRODUCT_SKU` reached 5 for this FPC.
3. **Supplier association and price:** link id `01a27eac-d111-70cd-aff2-cefc58b873fd`, supplier `SUP-001` (`01a25a6b-6a53-72bb-bf04-c022886a8f61`, business name “Manoj kumar”), supplier_sku `INP-2026-0002`, `unit_price = 20.0000`, `is_preferred = true`.
   Supplier business partner: GSTIN `29AABCB2115P2ZK` (prefix 29), state `Odisha`, state_code 21.
4. **Batch:** `BATCH-PAD-01`, id `01a27ecc-87b3-7d80-be44-af5c7b85ec78`, expiry `2027-12-31`, available `20.000 kg`. Because today is 17 Dec 2026 and expiry is in the future, it counts.
5. **GST config:** `commodity_tax_configs` id `01a27ec9-f765-700c-81a1-d96f7f174b3c`, commodity `PADDY_SEED`, CGST 2.5, SGST 2.5, IGST 5.0, combined 5.0, effective from `2026-12-16`, effective to null, active true.
6. **Catalogue API result for this product:** productId `01a27eac...`, unitPrice 20, gstConfigured true, gstPercentage 5, cgst 2.5, sgst 2.5, igst 5, availableQuantity 20, supplier `SUP-001`, supplier name “Manoj kumar”, batchNumber `BATCH-PAD-01`, expiryDate `2027-12-31`. Supply type resolves to **InterState** because supplier GSTIN key `GST:29` ≠ FPC GSTIN key `GST:21`. So the card shows `IGST 5%`.
7. **Card rendering:** name “Paddy”, “kg · Manoj kumar”, “Batch: BATCH-PAD-01 · Exp: 31 Dec 2027”, `₹20 / kg`, `IGST 5%`, `20 kg available`, stepper + Add enabled.
8. **Cart state:** adding 1 gives item `{productId: 01a27eac..., quantity: 1, unitPrice: 20, gstConfigured: true, cgstRatePercent: 2.5, sgstRatePercent: 2.5, igstRatePercent: 5, supplyType: 'InterState', supplierId: 01a25a6b..., availableQuantity: 20}`. Client total: subtotal 20, GST 1, grand total 21.
9. **Checkout:** supplier default `SUP-001`; warehouse selected `STR 003` (`Testing Store`, type `Warehouse`, state Jharkhand, id `01a25abc-9c1b-7928-b040-460d14961903`). Preview-tax sends `{supplierId, storeId, orderDate, lines:[{inputProductId, quantity:1, unit:'kg'}]}`; returns IGST 5%, taxable 20, GST 1, total 21, words “Rupees Twenty One Only”.
10. **Backend validation:** supplier active; store active Warehouse; product active; unit matches; supplier link exists and price 20 > 0; tax configured; supply type InterState (supplier GST:29 vs store state Jharkhand 20 → different); line tax = IGST 1.00.
11. **PO number:** preview was `PO-2026-0002` (assuming sequence last was 1); actual allocation incremented `fpc_document_sequences (fpc, PURCHASE_ORDER, 2026)` from 1 to 2 and returned `PO-2026-0002`.
12. **PO insert:** `purchase_orders` id `01a27f08-5fdc-73b6-93ec-51cdbe706427`, fpc `01a2541a...`, po_number `PO-2026-0002`, financial_year `2026`, supplier_id `01a25a6b...`, store_id `01a25abc...`, order_date `2026-12-16`, expected_delivery_date `2026-12-23`, status `PendingDelivery` initially, subtotal 20.00, gst 1.00, grand_total 21.00, has_unconfigured_tax_warning false, idempotency_key `b5c65bea-58d4-4e6f-9415-6f224a1fd7cd`, supplier/store snapshots filled, created_by `01a25419-ffde-75cb-bf1d-c9210095c6fa`.
13. **PO line insert:** id `01a27f08-607f-703c-927f-603e922fa6a4`, input_product `01a27eac...`, commodity `01a2318f-5c81...`, product_name_snapshot `Paddy`, quantity `1.000 kg`, unit_price `20.0000`, gst_rate 5.00, cgst_rate 0, cgst_amount 0, sgst_rate 0, sgst_amount 0, igst_rate 5.00, igst_amount 1.00, taxable 20.00, gst_amount 1.00, line_total 21.00, received_quantity 0, display_order 1.
14. **GST snapshot:** the line and header above. Later tax changes do not change them.
15. **Goods receipt:** id `01a27f08-c94a-79bf-ba59-6b28ab63bfdc`, delivery_challan_number `DC-53476`, receiving_officer `Testing_Flow_Reworked files`, received_at `2026-12-16 18:56:51+05:30`, idempotency_key `78880c61-804c-48f4-bb2e-2d865daa75a1`. Receipt line id `01a27f08-c94d-7ab9-8264-284239e629f0`, PO line `01a27f08-607f...`, received_quantity `1.000 kg`, batch_number null.
16. **Inventory ledger:** row `01a27f08-cbe5-7117-9d61-0a5949d515a9`, store `01a25abc...`, stock_domain `Input`, item_ref `01a27eac...`, commodity `01a2318f-5c81...`, unit `kg`, entered 1.000 kg, base_quantity_kg 1.000, movement `Inward`, reference_type `GOODS_RECEIPT`, reference_id = receipt id, line_id = receipt line id.
17. **Inventory balance:** input balance for `(fpc, store, Input, 01a27eac..., kg)` has on_hand 1.000 (the existing DB balance list contains 4 Produce rows plus this Input row; the printed head was cut but the ledger confirms the posting). Receipt status in response: `stockUpdated: true`, `inventoryEventCount: 1`.
18. **Final status:** `Received`, because the single line received 1 of 1. The PO detail and list show Received; the Receive button disappears (`hasOutstanding` false).

### B.14.2 Other POs in the same database (real)

| PO | Qty | Unit price | Taxable | IGST 5% | Total | Status | Notes |
|---|---|---|---|---|---|---|---|
| `PO-2026-0001` | 5 kg | 20 | 100.00 | 5.00 | 105.00 | PendingDelivery | No receipt |
| `PO-2026-0002` | 1 kg | 20 | 20.00 | 1.00 | 21.00 | Received | 1 receipt, 1 kg posted |
| `PO-2026-0003` | 1 kg | 20 | 20.00 | 1.00 | 21.00 | PendingDelivery | No receipt |
| `PO-2026-0004` | 1 kg | 20 | 20.00 | 1.00 | 21.00 | PendingDelivery | No receipt |
| `PO-2026-0005` | 20 kg | 20 | 400.00 | 20.00 | 420.00 | PendingDelivery | No receipt |

Catalogue availability for Paddy remains **20 kg** after these orders and the receipt, because batch availability is not reduced by orders or receipts and is not recalculated from `inventory_stock_balances`. This is the main "availability looks wrong" finding.

### B.14.3 Hypothetical example (clearly not from the database)

Suppose Paddy had CGST 2.5% + SGST 2.5% with a same-state supplier, 20 kg ordered at ₹20:
Taxable = 400.00; CGST = 10.00; SGST = 10.00; IGST = 0; GST = 20.00; line total = 420.00. Total is the same as IGST in this case, but the split columns differ. This illustrates why correcting supplier/FPC GSTINs matters for the document.

## B.15 Business-to-technical workflow mapping

| Business step | Non-technical explanation | UI screen | Frontend component | API | Backend service / method | DB tables | Result |
|---|---|---|---|---|---|---|---|
| TSF sets GST for a commodity | “Tax office sets the rate for the commodity” | TSF `/admin/catalog` → GST / Tax Rates | `TaxConfigsTab`, `TaxConfigModal` | `POST/PUT /catalog/tax-configs` | `CommodityTaxService.CreateAsync/UpdateAsync` | `commodity_tax_configs`, `audit_logs` | Active effective-dated tax row |
| FPC creates supplier | “Register the vendor” | `/fpc/suppliers` | `SuppliersPage`, `SupplierFormPage` | `/business-partners/suppliers` | Business partner/supplier services | `business_partners`, `suppliers` | Active supplier for FPC |
| FPC creates warehouse | “Set up a godown” | `/fpc/stores` | Store pages | `/stores` | `IStoreService` | `stores` | Active Warehouse store |
| FPC adds input product | “Add the item to our catalogue” | Manage Catalogue | `InputProductFormModal` | `POST /input-products` | `InputCatalogueService.CreateInputProductAsync` | `input_products`, `fpc_document_sequences`, `audit_logs` | Product with auto SKU `INP-FY-####` |
| FPC links supplier and price | “Tell the system who sells it and at what price” | Manage Catalogue | `LinkSupplierModal` | `POST /input-products/{id}/suppliers` | `InputCatalogueService.LinkSupplierAsync` | `input_product_suppliers`, `audit_logs` | Preferred/other supplier offer |
| FPC adds batch | “Say how much is available now” | Manage Catalogue | `AddBatchModal` | `POST /input-products/{id}/batches` | `InputCatalogueService.AddBatchAsync` | `input_product_batches`, `audit_logs` | Available quantity appears on card |
| FPC browses/searches | “Look for products” | Product Catalogue & Cart | `CatalogueFilters`, `CatalogueGrid`, `ProductCard` | `GET /catalogue` | `InputCatalogueService.GetCatalogueAsync` + `CommodityTaxService` | `input_products`, `input_product_suppliers`, `suppliers`, `business_partners`, `input_product_batches`, `commodities`, `commodity_tax_configs`, `fpcs` | Product cards with price, GST, availability |
| FPC adds to cart | “Put items in the basket” | Product Catalogue & Cart | `ProductCard`, `CartPanel`, `cartSlice` | none | client Redux | — | Cart lines and client totals |
| FPC checks out | “Choose supplier, warehouse, dates” | Checkout | `PurchaseOrderCheckoutPage` | `GET /next-po-number`, `GET suppliers`, `GET eligible-warehouses`, `POST /purchase-orders/preview-tax` | `PurchaseOrderService.GetNextPoNumberAsync/PreviewTaxAsync` + tax service | `fpc_document_sequences`, supplier/store, tax config | Preview number and server totals |
| FPC submits PO | “Place the order” | Checkout | `PurchaseOrderCheckoutPage` → `createPurchaseOrder` | `POST /purchase-orders` | `PurchaseOrderService.CreatePurchaseOrderAsync` + `INumberSequenceService` | `purchase_orders`, `purchase_order_lines`, `fpc_document_sequences`, `audit_logs` | PO `PendingDelivery`, number allocated |
| FPC views PO | “See the order and print it” | Purchase Orders → View | `PurchaseOrderDocumentPage`, `PurchaseOrderDocument` | `GET /purchase-orders/{id}/document` | `PurchaseOrderService.GetDocumentAsync` | PO, lines, receipts, `fpcs` | Printable PO document |
| FPC lists/filters POs | “Find orders and check status” | Purchase Orders | `PurchaseOrdersPage`, table, cards | `GET /purchase-orders`, `GET /purchase-orders/summary` | `GetPurchaseOrdersAsync/GetSummaryAsync` | `purchase_orders`, `purchase_order_lines`, supplier/store snapshots | List and KPIs |
| FPC starts receipt | “Goods arrived; open the order” | Purchase Orders → Receive | `ReceiveGoodsModal` | `GET /purchase-orders/{id}/receivable-lines` | `GetReceivableLinesAsync` | `purchase_orders`, `purchase_order_lines` | Outstanding lines |
| FPC confirms receipt | “Record what arrived” | Receive Goods modal | `ReceiveGoodsModal` + `useReceiveGoodsForm` | `POST /purchase-orders/{id}/receipts` | `GoodsReceiptService.CreateReceiptAsync` + `StockPostingService.PostInwardAsync` | `goods_receipts`, `goods_receipt_lines`, `purchase_order_lines`, `purchase_orders`, `inventory_stock_ledger`, `inventory_stock_balances`, `audit_logs` | Receipt saved, status updated, stock inward |
| FPC checks balance (any inventory screen) | “Confirm stock is in” | Stores/inventory (outside this feature) | — | store/inventory APIs | — | `inventory_stock_balances`, `inventory_stock_ledger` | Input on-hand increased |

## B.16 Current implementation status and gaps

Status legend: **Verified** = code present and checked against DB/API; **Implemented, not verified end-to-end** = code present; I did not run the flow in this session; **Partial**; **UI only**; **Backend only**; **Blocked by data/config**; **Defective**; **Not implemented**.

| Capability | Status | Evidence / notes |
|---|---|---|
| Global commodity master and TSF GST configuration | Verified (DB + code) | `commodity_tax_configs` has 2 active rows; `/admin/catalog` has GST tab; write APIs `CommodityTaxService` |
| FPC Manage Catalogue list | Verified (code + data read) | 7 input products exist; page/API code present |
| Create input product + auto SKU | Verified (data + code) | `INP-2026-0001..0005` exist for one FPC, `INP-EU-245` older; item-kind validation present |
| Duplicate variant guard | Verified (code) | `EnsureNoDuplicateVariantAsync` |
| Edit product / activate-deactivate | Implemented, not verified end-to-end | `UpdateInputProductAsync`; commodity lock after history |
| Supplier link + price + preferred | Verified (data) | 5 links, one soft-deleted, preferred flags present |
| Batch add/update/remove | Verified (data + code) | 2 batches exist; upsert by batch number; no separate PUT |
| Catalogue eligibility (active product + active supplier) | Verified (code + data) | 7 products, 6 for FPC A, 1 for FPC B; “jankirama” link soft-deleted so hidden |
| Catalogue availability from batches | Verified (code + data) | Paddy shows 20 kg from batch even after PO and receipt; stock balance is 1 kg |
| Catalogue availability from inventory balances | **Not implemented (by design gap)** | Only `GetCatalogueProductAsync` reads balances; list API and card do not |
| ProductCard Add / clamp | Verified (code + unit tests) | `availableQuantity <= 0` disables; quantity clamped to floor(available) |
| Cart Redux state | Verified (code + tests) | In-memory only, no persistence; cleared on PO success |
| Cart price refresh across pages | Partial | Only selected from currently loaded catalogue page; checkout fixes via preview-tax |
| Checkout supplier/warehouse/date form | Implemented, not verified end-to-end | Defaults and validation present; tax preview wired |
| Checkout remarks input | **Defective (UI)** | Hidden `<input type="hidden" {...register('remarks')} />`; user cannot type remarks |
| Checkout supplier restriction | Partial | Lists all active suppliers; mismatched supplier fails only at server |
| Server tax preview | Verified (code) | Recomputes with order date and selected supplier/store; advisory-lock tax configs |
| Purchase Order creation | Verified (data + code) | 5 POs exist with numbers, snapshots and tax lines; idempotency key columns filled |
| Idempotent replay | Implemented, not verified end-to-end | Advisory lock + key lookup; replay path code present |
| PO numbering preview and allocation | Verified (data + code) | `PURCHASE_ORDER` sequence last 5, 5 POs; preview is read-only |
| PO list/search/filter/summary | Implemented, not verified end-to-end | Code present; data returns 5 orders; `Cancelled` pill missing though status exists |
| PO detail/document/print/download | Implemented, not verified end-to-end | Document page from source; no server PDF; print via browser |
| PO remarks shown on document | Partial | `MapPurchaseOrderReceiptModel` shows remarks if present, but UI cannot enter them; DB POs have no remarks |
| Goods receipt (partial and full) | Verified (data + code) | PO-2026-0002 full receipt `DC-53476`; one partial scenario not present in DB |
| Receipt duplicate challan protection | Verified (code + unique index) | Case-insensitive check + unique index |
| Receipt idempotency | Implemented, not verified end-to-end | Advisory lock + key lookup; replay returns `StockUpdated: true` and line count even without re-posting |
| Inventory stock inward | Verified (data + code) | 1 ledger row `GOODS_RECEIPT`, 1 kg; balance row exists |
| PO status transitions | Verified (data + code) | PO-2026-0002 Received; others PendingDelivery; PartiallyReceived path in `ResolveStatus` not present in data |
| Receipt updates catalogue batch availability | **Not implemented** | Batch remains 20; availability is unrelated to stock |
| Quality inspection / rejection / accepted vs rejected quantity | Not implemented | Only free-text `inspection_notes`; PO terms mention verification |
| Purchase order cancellation | **Not implemented** (UI/API) | `Cancelled` enum exists, receipt rejects Cancelled, but no endpoint sets it; no Cancel button/pill |
| PO edit / delete / close | Not implemented | No endpoints |
| Supplier SKU on PO document | Not implemented | Snapshot not stored on PO lines; document prints product name/pack |
| Separate catalogue product detail screen | Backend only | `GET /catalogue/{id}` and hook exist; no page uses it |
| Goods receipts list on UI | Partial | API `GET /receipts` exists; UI doesn’t call it, detail DTO includes receipts, and document does not list receipt history |
| Frontend role access for TsfAdmin | Blocked by guard | Backend gives TsfAdmin View, but pages require FpcAdmin |
| Cart quantity vs batch availability on server | Not enforced | Server accepts quantity > batch; client limit only |
| Caching (app-level) | Not used for this feature | No `ICacheService` in these services; RTK tags on client |
| Background processing | Not applicable | Synchronous only |
| Error handling / ProblemDetails / correlation | Verified (code) | Global middleware; 401 observed without auth |
| RLS on tenant tables | Verified (DB + migration) | Forced RLS on all 7 new tables and existing tenant tables inspected |
| Audit logging | Verified (code + migration) | `audit_logs` inserts in all mutations |
| Manual end-to-end UI verification | **Not performed in this session** | No credentials; UI inspected from source/tests |

### B.16.1 Known defects and gaps (summary)

1. **“GST not configured” for some products is a data/configuration condition, not a code failure.** In the current DB, commodities used by products `Seed` (BEE_COLONIES), `Smaple1` (MUSHROOM_SPAWN) and `Testing` (SOLAR_PUMPS) have no active tax rows. `PADDY_SEED` has one, so Paddy/paddy-seed products show GST.
2. **Zero availability on cards is defined by missing/expired/zero batches**, not by stock. Products `Seed` (BEE_COLONIES), `Smaple1`, `Testing` have no batch at all; `Seed` in the other FPC has no batch; `jankirama` has no visible supplier link.
3. **Add disabled despite stock** happens because availability comes from batches only. A product with 1 kg in `inventory_stock_balances` still shows the batch sum. This is a real gap between inventory and catalogue.
4. **IGST vs CGST+SGST** can surprise users when GSTIN prefixes and state names do not agree (seen on SUP-001 and the FPC). The helper prioritises the GSTIN prefix.
5. **Remarks cannot be entered** in checkout because the input is hidden.
6. **Receiving does not reduce/increase batches**, and placing a PO does not reserve or reduce batch availability. Availability can stay unchanged after ordering all stock or receiving goods.
7. **Supplier selection is not limited to the cart’s linked suppliers**; a wrong choice fails at submit with a server validation error.
8. **Idempotency is per page mount**: reloading checkout after a timeout creates a new key.
9. **PO summary is not invalidated after creating a PO** in RTK Query (only PO list and detail); it refreshes on later navigation/refetch.
10. **Cancelled status is dead in the UI/API**; no cancel operation.
11. **No batch/Po quantity check on the server**: direct API calls can order more than batch quantity.
12. **TsfAdmin cannot open these pages in the frontend** due to `FpcAdmin` role guard, although the backend grants `View`.
13. **Catalogue supplier filter** (`supplierId`) is supported by the backend but not exposed in the UI.

## B.17 Manual testing guide (development database, safe test data)

> **Safety:** Use the development FPC (`Testing_Flow_Reworked files` or `Testing Full FLow`). Do not use production data. Do not delete existing POs/receipts. All steps below add data unless marked read-only. Use distinct test names, batch numbers and challan numbers. If something differs from expected, use the “if different” column before changing anything.

| # | Role | Starting page | Action | Data to enter | Expected result | If the result differs |
|---|---|---|---|---|---|---|
| T1 | TSF Admin | `/admin/catalog` | Open **GST / Tax Rates**; add a rate for an input commodity without a rate (e.g. Mushroom Spawn) | CGST 2.5, SGST 2.5, IGST 5, effective from today, active | Row appears; related product card changes from “GST not configured” to a rate badge | Confirm the commodity item kind is `INPUT_SUPPLY`; refresh the catalogue |
| T2 | FPC Admin | `/fpc/suppliers` | Check an active supplier exists with correct GSTIN and state | — | Active supplier with state and GSTIN | Create/activate a supplier; correct GSTIN state prefix if it is wrong |
| T3 | FPC Admin | `/fpc/stores` | Check an active **Warehouse** store exists | — | Active store, type Warehouse | Create or activate a Warehouse store |
| T4 | FPC Admin | `/fpc/procurement/input-catalogue/manage` | Click **Add Input Product** and save | Commodity = Paddy Seed (or another active input commodity), Name “QA Guide Product”, Category Seeds, Unit kg, Pack “1 kg test pack” | Green saved message; new row; SKU `INP-2026-####` shown | Read the alert (duplicate name/pack/unit, inactive commodity); check commodity item kind |
| T5 | FPC Admin | Manage Catalogue | On new product click **+ Supplier**, save price | Active supplier, unit price 25, prefer supplier | “Preferred” badge and `₹25/kg` shown | Check supplier is active; price > 0 |
| T6 | FPC Admin | Manage Catalogue | On new product click **+ Batch**, save | Batch “QA-BATCH-01”, qty 10, expiry = future date (e.g. 2027-12-31) | Batch listed with 10 kg | Batch number unique per product; expiry not in the past |
| T7 | FPC Admin | `/fpc/procurement/input-catalogue` | Search “QA Guide Product” | Search text | Card appears with `10 kg available`, price ₹25, correct GST badge, batch and expiry | Check product active, supplier active, batch not expired; clear category filter |
| T8 | FPC Admin | Catalogue | Click **+ Add** and increment to 3 | — | Cart shows 3, totals update; stepper stops at 10 | If disabled, availability is 0; return to T6 |
| T9 | FPC Admin | Catalogue | Filter category and search | Seeds; “paddy” | Only matching products | Check search uses name or SKU |
| T10 | FPC Admin | Catalogue | Remove product from cart, then add it back and go to checkout | — | Checkout shows Step 1–4 and “n Items Selected” | If cart empty, add a product first |
| T11 | FPC Admin | Checkout | Select supplier, warehouse, order date today, expected delivery next week; watch tax preview | Supplier linked in T5, Warehouse store | Summary cards fill; auto PO number preview; totals show server values | If totals do not appear, check supplier/store/dates; check browser network for preview-tax errors |
| T12 | FPC Admin | Checkout | Confirm & Place Purchase Order | — | Success modal “Purchase Order Created Successfully”; banner Pending Delivery; cart badge resets | Read error alert; do not retry blindly. Check Purchase Orders list first |
| T13 | FPC Admin | `/fpc/procurement/purchase-orders` | Search the new PO number | PO number | Order listed with supplier, store, total, status Pending Delivery; summary Total Orders +1 | Refresh page; check status filter is All |
| T14 | FPC Admin | Purchase Orders | Click **View** | — | Document shows correct PO number, supplier, warehouse, lines, GST split, totals, words; Print and Download buttons work | Check FPC profile fields; check PO exists in DB |
| T15 | FPC Admin | Purchase Orders | Open **Receive** on the new PO; enter partial quantity | Challan number unique e.g. `QA-DC-001`, Receiving Officer default, 2 of 3 kg, notes “partial test” | Notification . PO status becomes Partially Received; Receive still visible | Check challan unique on this PO; quantity ≤ remaining |
| T16 | FPC Admin | Purchase Orders | Open **Receive** again and receive remaining quantity | New challan e.g. `QA-DC-002`, 1 kg | Status becomes Received; Receive button disappears; no further receipt possible | If Receive still appears, check other lines/outstanding; refresh |
| T17 | FPC Admin | Purchase Orders | Try the same challan again on a new receive attempt for another outstanding PO | Same challan number on same PO | Error “A goods receipt with this delivery challan number already exists for this purchase order.” | This is expected duplicate protection |
| T18 | FPC Admin | Store inventory (outside this feature) | Check input stock for the product and warehouse | — | On-hand increased by total received (3 kg across two receipts) | Check `inventory_stock_ledger` rows with reference type `GOODS_RECEIPT`; check receipt status; if missing, collect correlation id |
| T19 | FPC Admin | Manage Catalogue | Check batch quantity for the product after receipt | — | Batch still shows the manually entered 10 kg (not reduced by order and not changed by receipt) | This is a known limitation, not a UI error |
| T20 | FPC Admin | Catalogue | Open the product card of a product with no batch | — | Shows `0 unit available`; Add disabled | Confirm no valid batch exists in Manage Catalogue |
| T21 | FPC Admin | Checkout | Select a supplier that is not linked to the cart product and submit | — | Server error: “Selected supplier does not offer '…'.”; cart retained | Select the linked supplier |
| T22 | FPC Admin | `/fpc/procurement/input-catalogue/manage` | Try to change Global Commodity on a product that already has a PO | Different commodity | Error “Global Commodity cannot be changed…” | This is expected; deactivate and create a new product instead |
| T23 | TSF Admin | `/admin/catalog` | Deactivate or add an overlapping tax row | — | Overlap rejected; deactivated tax no longer applies to new previews | Check effective dates and active flag |
| T24 | Any | API/DB | Call `GET /api/v1/supplier-procurement/catalogue` without a token | — | HTTP 401 | Check API is running and base URL is correct |

## B.18 Known limitations and unresolved issues

1. **Batch availability and warehouse stock are disconnected.** Orders and receipts never change `input_product_batches`; the catalogue list never shows `inventory_stock_balances`. Decide whether availability should mean "orderable batch quantity", "on-hand stock", or both, and design the linkage.
2. **Checkout remarks field is hidden.** The model/API support remarks; the UI does not expose it.
3. **No purchase order cancellation/close flow** although the status enum and receipt guard exist.
4. **No quality inspection / received vs accepted / rejected quantity workflow.** `inspection_notes` is informational only.
5. **No PO edit or versioning.** Orders are immutable after creation; only received quantities change.
6. **Supplier selection in checkout is not filtered by the cart’s linked suppliers.**
7. **No server-side check that ordered quantity is within available batch quantity.**
8. **No batch-availability reduction or reservation on order placement.**
9. **Goods receipt UI has no batch/expiry entry**, and receipt lines store `batch_number` null; batch tracking at receipt is absent.
10. **GSTIN/state mismatch handling** prioritises GSTIN prefix and is sensitive to bad master data; current data contains such mismatches (supplier GSTINs start 29 while states are Odisha/Jharkhand; the FPC GSTIN starts 21 while state is Jharkhand).
11. **`PurchaseOrderDetailDto` lacks supplier SKU and per-line commodity code/name** in the mapped DTO (though the DB line snapshots store them); PO document shows product name/pack and tax only.
12. **Store location and address are both set from `StoreAddressSnapshot`** in `MapDetail`; the list DTO’s `StoreLocation` also uses the full address snapshot. Confirm whether a separate location is intended.
13. **The goods receipt replay result** reports `StockUpdated: true` and `InventoryEventCount = lines.Count` even when it is replaying a previously saved receipt and posts nothing new.
14. **No list of receipts on the PO document UI**; the detail API contains receipts, but the page does not render a receipt history section.
15. **TsfAdmin can read via API (when a tenant context is active) but is blocked from the pages by the `FpcAdmin` role guard.** Whether TsfAdmin should view these screens is unresolved.
16. **PO summary tag is not invalidated after PO creation**, so the summary cards on the catalogue/orders page can be stale until refetched.
17. **The PO number preview is not reserved**, so it can be stale under concurrent use. The actual number is authoritative.
18. **Idempotency key is regenerated on page reload**, so a reloaded checkout after a network failure can duplicate an order. There is no lookup-by-key endpoint for users.
19. **`FinancialYearHelper` was not re-read in this session.** Current data shows FY code `2026` for December 2026 (calendar-style code). Confirm the exact financial-year cut-off before depending on the format across April.
20. **Catalogue and PO search are not debounced**, causing a server request per keystroke; Manage Catalogue is debounced at 300 ms.
21. **No application-level cache** on these endpoints; every catalogue call hits the database and tax table. RTK `keepUnusedDataFor: 0` forces fresh catalogue fetches.
22. **`GetCatalogueAsync` total count vs items:** total is counted before per-product link selection; a product passing the query could theoretically be skipped in items if its active links filter out, which would make `totalCount` larger than the visible number. Not observed in current data but possible.

---

**End of guide.**
