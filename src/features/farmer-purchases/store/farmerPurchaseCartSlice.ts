import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { FarmerCartItemState } from '../types/farmerPurchase.types';
import { readFarmerScopedCart } from './farmerPurchaseCartPersistence';

export interface FarmerPurchaseCartState {
  items: FarmerCartItemState[];
}

const initialState: FarmerPurchaseCartState = {
  items: [],
};

function clampWholeQuantity(quantity: number, availableQuantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  const whole = Math.floor(quantity);
  if (whole <= 0) return 0;
  if (availableQuantity <= 0) return 0;
  return Math.min(whole, Math.floor(availableQuantity));
}

const farmerPurchaseCartSlice = createSlice({
  name: 'farmerPurchaseCart',
  initialState,
  reducers: {
    addFarmerCartItem(
      state,
      action: PayloadAction<Omit<FarmerCartItemState, 'quantity'> & { quantity?: number }>
    ) {
      const incoming = action.payload;
      if (incoming.availableQuantity <= 0) return;
      const existing = state.items.find((item) => item.productId === incoming.productId);
      if (existing) {
        Object.assign(existing, {
          ...incoming,
          quantity: clampWholeQuantity(
            existing.quantity + (incoming.quantity ?? 1),
            incoming.availableQuantity
          ),
        });
        return;
      }
      const quantity = clampWholeQuantity(incoming.quantity ?? 1, incoming.availableQuantity);
      if (quantity <= 0) return;
      state.items.push({ ...incoming, quantity });
    },
    setFarmerCartItemQuantity(
      state,
      action: PayloadAction<{ productId: string; quantity: number }>
    ) {
      const item = state.items.find((entry) => entry.productId === action.payload.productId);
      if (!item) return;
      const next = clampWholeQuantity(action.payload.quantity, item.availableQuantity);
      if (next <= 0) {
        state.items = state.items.filter((entry) => entry.productId !== action.payload.productId);
        return;
      }
      item.quantity = next;
    },
    incrementFarmerCartItem(state, action: PayloadAction<string>) {
      const item = state.items.find((entry) => entry.productId === action.payload);
      if (!item) return;
      item.quantity = clampWholeQuantity(item.quantity + 1, item.availableQuantity);
    },
    decrementFarmerCartItem(state, action: PayloadAction<string>) {
      const item = state.items.find((entry) => entry.productId === action.payload);
      if (!item) return;
      const next = item.quantity - 1;
      if (next <= 0) {
        state.items = state.items.filter((entry) => entry.productId !== action.payload);
        return;
      }
      item.quantity = next;
    },
    removeFarmerCartItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((entry) => entry.productId !== action.payload);
    },
    clearFarmerCart(state) {
      state.items = [];
    },
    hydrateFarmerCart(state, action: PayloadAction<FarmerCartItemState[]>) {
      state.items = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(
      (
        action
      ): action is {
        type: string;
        payload?: { user?: { userId?: string; activeFpcId?: string | null }; activeFpcId?: string };
      } => action.type === 'auth/setCredentials',
      (state, action) => {
        const userId = action.payload?.user?.userId ?? null;
        const fpcId = action.payload?.activeFpcId ?? action.payload?.user?.activeFpcId ?? null;
        state.items = readFarmerScopedCart(fpcId, userId);
      }
    );
    builder.addMatcher(
      (action) => action.type === 'auth/setActiveFpc' || action.type === 'auth/loggedOut',
      (state) => {
        state.items = [];
      }
    );
  },
});

export const {
  addFarmerCartItem,
  setFarmerCartItemQuantity,
  incrementFarmerCartItem,
  decrementFarmerCartItem,
  removeFarmerCartItem,
  clearFarmerCart,
  hydrateFarmerCart,
} = farmerPurchaseCartSlice.actions;

export default farmerPurchaseCartSlice.reducer;
