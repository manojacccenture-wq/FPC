import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  CartItemState,
  CartValidationIssueDto,
  CartValidationResultDto,
} from '../types/supplierProcurement.types';
import { readScopedCart } from './cartPersistence';

export type CatalogueTabKey = 'catalogue' | 'orders';

export interface CartState {
  items: CartItemState[];
  activeTab: CatalogueTabKey;
  validationIssues?: CartValidationIssueDto[];
}

const initialState: CartState = {
  items: [],
  activeTab: 'catalogue',
  validationIssues: [],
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
      state.validationIssues = [];
    },
    setCatalogueTab(state, action: PayloadAction<CatalogueTabKey>) {
      state.activeTab = action.payload;
    },
    hydrateCart(state, action: PayloadAction<CartItemState[]>) {
      state.items = action.payload;
      state.validationIssues = [];
    },
    applyValidatedCart(state, action: PayloadAction<CartValidationResultDto>) {
      const result = action.payload;
      const byProductId = new Map(result.items.map((v) => [v.productId, v]));
      const nextItems: CartItemState[] = [];
      for (const existing of state.items) {
        const validated = byProductId.get(existing.productId);
        if (!validated) {
          nextItems.push(existing);
          continue;
        }
        if (!validated.isValid || !validated.product || validated.clampedQuantity <= 0) {
          continue;
        }
        const fresh = validated.product;
        nextItems.push({
          ...existing,
          name: fresh.name,
          category: fresh.category,
          packDescription: fresh.packDescription,
          sku: fresh.sku,
          unit: fresh.unit,
          unitPrice: fresh.unitPrice,
          gstPercentage: fresh.gstPercentage,
          gstConfigured: fresh.gstConfigured,
          cgstRatePercent: fresh.cgstRatePercent,
          sgstRatePercent: fresh.sgstRatePercent,
          igstRatePercent: fresh.igstRatePercent,
          supplyType: fresh.supplyType,
          availableQuantity: fresh.availableQuantity,
          supplierId: fresh.supplierId ?? existing.supplierId,
          supplierCode: fresh.supplierCode,
          supplierName: fresh.supplierName,
          supplierSku: fresh.supplierSku,
          quantity: validated.clampedQuantity,
        });
      }
      state.items = nextItems;
      state.validationIssues = result.issues ?? [];
    },
    dismissCartValidationIssues(state) {
      state.validationIssues = [];
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(
      (action): action is { type: string; payload?: { user?: { userId?: string; activeFpcId?: string | null }; activeFpcId?: string } } =>
        action.type === 'auth/setCredentials',
      (state, action) => {
        const userId = action.payload?.user?.userId ?? null;
        const fpcId = action.payload?.activeFpcId ?? action.payload?.user?.activeFpcId ?? null;
        state.items = readScopedCart(fpcId, userId);
        state.validationIssues = [];
      }
    );
    builder.addMatcher(
      (action): action is { type: string; payload?: { fpcId?: string; userId?: string } } =>
        action.type === 'auth/setActiveFpc',
      (state) => {
        state.items = [];
        state.validationIssues = [];
      }
    );
    builder.addMatcher(
      (action) => action.type === 'auth/loggedOut',
      (state) => {
        state.items = [];
        state.validationIssues = [];
      }
    );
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
  hydrateCart,
  applyValidatedCart,
  dismissCartValidationIssues,
} = cartSlice.actions;

export default cartSlice.reducer;
