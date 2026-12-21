import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { createInitialFlow03DemoState } from './demoReset';
import {
  applySimulatedGoodsReceipt,
  buildDemoProduct,
  buildSimulatedPurchaseOrder,
  type AddDemoProductPayload,
  type SimulateGoodsReceiptPayload,
} from './demoService';
import type { DemoFlow03View } from './demo.types';

/**
 * Strictly in-memory Redux slice for Flow 03 Safe Demo Mode.
 * NEVER persisted to localStorage, sessionStorage, IndexedDB, or PostgreSQL.
 */
const demoSlice = createSlice({
  name: 'homeTourDemo',
  initialState: createInitialFlow03DemoState,
  reducers: {
    setDemoView(state, action: PayloadAction<DemoFlow03View>) {
      state.activeView = action.payload;
    },
    addDemoProduct(state, action: PayloadAction<AddDemoProductPayload>) {
      const product = buildDemoProduct(state, action.payload);
      state.products.unshift(product);
      state.nextProductSeq += 1;
      state.simulatedEvents.push(`Simulated product added: ${product.name} (${product.sku})`);
    },
    linkDemoSupplier(
      state,
      action: PayloadAction<{
        productId: string;
        supplierId: string;
        supplierSku: string;
        unitPrice: number;
        isPreferred: boolean;
      }>
    ) {
      const product = state.products.find((p) => p.id === action.payload.productId);
      const supplier = state.suppliers.find((s) => s.id === action.payload.supplierId);
      if (!product || !supplier) return;

      if (action.payload.isPreferred) {
        product.supplierLinks.forEach((l) => {
          l.isPreferred = false;
        });
      }

      const existing = product.supplierLinks.find((l) => l.supplierId === supplier.id);
      if (existing) {
        existing.supplierSku = action.payload.supplierSku.trim();
        existing.unitPrice = Math.max(0, action.payload.unitPrice);
        existing.isPreferred = action.payload.isPreferred || existing.isPreferred;
      } else {
        product.supplierLinks.push({
          __demo: true,
          id: `demo-link-${Date.now()}-${product.supplierLinks.length}`,
          supplierId: supplier.id,
          supplierCode: supplier.code,
          supplierName: supplier.name,
          supplierSku: action.payload.supplierSku.trim(),
          unitPrice: Math.max(0, action.payload.unitPrice),
          isPreferred: action.payload.isPreferred || product.supplierLinks.length === 0,
        });
      }
      state.simulatedEvents.push(
        `Simulated supplier linked: ${supplier.name} → ${product.name}`
      );
    },
    removeDemoSupplierLink(
      state,
      action: PayloadAction<{ productId: string; linkId: string }>
    ) {
      const product = state.products.find((p) => p.id === action.payload.productId);
      if (!product) return;
      product.supplierLinks = product.supplierLinks.filter(
        (l) => l.id !== action.payload.linkId
      );
    },
    addDemoCartItem(state, action: PayloadAction<{ productId: string; supplierId?: string }>) {
      const existing = state.cart.find((c) => c.productId === action.payload.productId);
      if (existing) {
        existing.quantity += 1;
        return;
      }
      state.cart.push({
        __demo: true,
        productId: action.payload.productId,
        supplierId: action.payload.supplierId || state.selectedSupplierId,
        quantity: 1,
      });
    },
    incrementDemoCartItem(state, action: PayloadAction<string>) {
      const item = state.cart.find((c) => c.productId === action.payload);
      if (item) item.quantity += 1;
    },
    decrementDemoCartItem(state, action: PayloadAction<string>) {
      const item = state.cart.find((c) => c.productId === action.payload);
      if (!item) return;
      if (item.quantity <= 1) {
        state.cart = state.cart.filter((c) => c.productId !== action.payload);
      } else {
        item.quantity -= 1;
      }
    },
    removeDemoCartItem(state, action: PayloadAction<string>) {
      state.cart = state.cart.filter((c) => c.productId !== action.payload);
    },
    clearDemoCart(state) {
      state.cart = [];
    },
    setDemoSelectedSupplier(state, action: PayloadAction<string>) {
      state.selectedSupplierId = action.payload;
    },
    setDemoSelectedStore(state, action: PayloadAction<string>) {
      state.selectedStoreId = action.payload;
    },
    setDemoExpectedDeliveryDate(state, action: PayloadAction<string>) {
      state.expectedDeliveryDate = action.payload;
    },
    setDemoRemarks(state, action: PayloadAction<string>) {
      state.remarks = action.payload;
    },
    simulateCreateDemoPo(state) {
      const po = buildSimulatedPurchaseOrder(state);
      if (!po) return;
      state.orders.unshift(po);
      state.activeDocumentOrderId = po.id;
      state.nextPoSeq += 1;
      state.cart = [];
      state.remarks = '';
      state.activeView = 'document';
      state.simulatedEvents.push(`Simulated PO created (NOT POSTED): ${po.poNumber}`);
    },
    simulateCancelDemoPo(
      state,
      action: PayloadAction<{ orderId: string; reason: string }>
    ) {
      const order = state.orders.find((o) => o.id === action.payload.orderId);
      if (!order || order.status !== 'PendingDelivery') return;
      order.status = 'Cancelled';
      order.cancellationReason = action.payload.reason.trim() || 'Cancelled in Demo Mode';
      state.simulatedEvents.push(`Simulated PO cancelled: ${order.poNumber}`);
    },
    simulateReceiveDemoGoods(state, action: PayloadAction<SimulateGoodsReceiptPayload>) {
      const orderIndex = state.orders.findIndex((o) => o.id === action.payload.orderId);
      if (orderIndex < 0) return;
      const { updatedOrder, receipt } = applySimulatedGoodsReceipt(
        state.orders[orderIndex],
        state.nextGrnSeq,
        action.payload
      );
      state.orders[orderIndex] = updatedOrder;
      state.nextGrnSeq += 1;
      state.activeDocumentOrderId = updatedOrder.id;
      state.latestGrnId = receipt.id;
      state.simulatedEvents.push(
        `Simulated GRN preview generated (NO STOCK POSTED): ${receipt.receiptNumber}`
      );
    },
    openDemoDocument(state, action: PayloadAction<string>) {
      state.activeDocumentOrderId = action.payload;
      state.activeView = 'document';
    },
    resetFlow03Demo() {
      return createInitialFlow03DemoState();
    },
  },
});

export const {
  setDemoView,
  addDemoProduct,
  linkDemoSupplier,
  removeDemoSupplierLink,
  addDemoCartItem,
  incrementDemoCartItem,
  decrementDemoCartItem,
  removeDemoCartItem,
  clearDemoCart,
  setDemoSelectedSupplier,
  setDemoSelectedStore,
  setDemoExpectedDeliveryDate,
  setDemoRemarks,
  simulateCreateDemoPo,
  simulateCancelDemoPo,
  simulateReceiveDemoGoods,
  openDemoDocument,
  resetFlow03Demo,
} = demoSlice.actions;

export default demoSlice.reducer;
