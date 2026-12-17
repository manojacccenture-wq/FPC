import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CartItemState } from '../types/supplierProcurement.types';

export type CatalogueTabKey = 'catalogue' | 'orders';

export interface CartState {
  items: CartItemState[];
  activeTab: CatalogueTabKey;
}

const initialState: CartState = {
  items: [],
  activeTab: 'catalogue',
};

function clampQuantity(quantity: number, availableQuantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  const whole = Math.floor(quantity);
  if (whole <= 0) return 0;
  if (availableQuantity <= 0) return 0;
  return Math.min(whole, Math.floor(availableQuantity));
}

const cartSlice = createSlice({
  name: 'supplierProcurementCart',
  initialState,
  reducers: {
    addCartItem(state, action: PayloadAction<Omit<CartItemState, 'quantity'> & { quantity?: number }>) {
      const incoming = action.payload;
      if (incoming.availableQuantity <= 0) return;
      const existing = state.items.find((item) => item.productId === incoming.productId);
      if (existing) {
        existing.availableQuantity = incoming.availableQuantity;
        existing.unitPrice = incoming.unitPrice;
        existing.gstPercentage = incoming.gstPercentage;
        existing.gstConfigured = incoming.gstConfigured;
        existing.cgstRatePercent = incoming.cgstRatePercent;
        existing.sgstRatePercent = incoming.sgstRatePercent;
        existing.igstRatePercent = incoming.igstRatePercent;
        existing.supplyType = incoming.supplyType;
        existing.supplierId = incoming.supplierId;
        existing.supplierCode = incoming.supplierCode;
        existing.supplierName = incoming.supplierName;
        existing.supplierSku = incoming.supplierSku;
        existing.quantity = clampQuantity(
          existing.quantity + (incoming.quantity ?? 1),
          incoming.availableQuantity
        );
        return;
      }
      const quantity = clampQuantity(incoming.quantity ?? 1, incoming.availableQuantity);
      if (quantity <= 0) return;
      state.items.push({ ...incoming, quantity });
    },
    setCartItemQuantity(
      state,
      action: PayloadAction<{ productId: string; quantity: number }>
    ) {
      const item = state.items.find((entry) => entry.productId === action.payload.productId);
      if (!item) return;
      const next = clampQuantity(action.payload.quantity, item.availableQuantity);
      if (next <= 0) {
        state.items = state.items.filter((entry) => entry.productId !== action.payload.productId);
        return;
      }
      item.quantity = next;
    },
    incrementCartItem(state, action: PayloadAction<string>) {
      const item = state.items.find((entry) => entry.productId === action.payload);
      if (!item) return;
      item.quantity = clampQuantity(item.quantity + 1, item.availableQuantity);
    },
    decrementCartItem(state, action: PayloadAction<string>) {
      const item = state.items.find((entry) => entry.productId === action.payload);
      if (!item) return;
      const next = item.quantity - 1;
      if (next <= 0) {
        state.items = state.items.filter((entry) => entry.productId !== action.payload);
        return;
      }
      item.quantity = next;
    },
    removeCartItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((entry) => entry.productId !== action.payload);
    },
    clearCart(state) {
      state.items = [];
    },
    setCatalogueTab(state, action: PayloadAction<CatalogueTabKey>) {
      state.activeTab = action.payload;
    },
  },
});

export const {
  addCartItem,
  setCartItemQuantity,
  incrementCartItem,
  decrementCartItem,
  removeCartItem,
  clearCart,
  setCatalogueTab,
} = cartSlice.actions;

export default cartSlice.reducer;
