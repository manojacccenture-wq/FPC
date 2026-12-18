import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { rootReducer, type RootState } from './rootReducer';
import { baseApi } from '../api/baseApi';
import { rtkQueryErrorMiddleware } from '../api/errorMiddleware';
import { geocodingApi } from '../../features/onboarding/api/geocodingApi';
import { ifscApi } from '../../features/onboarding/api/ifscApi';
import { purchaseOrdersApi } from '../../features/supplier-procurement/api/purchaseOrdersApi';
import {
  addCartItem,
  applyValidatedCart,
  clearCart,
  decrementCartItem,
  hydrateCart,
  incrementCartItem,
  removeCartItem,
  setCartItemQuantity,
} from '../../features/supplier-procurement/store/cartSlice';
import {
  clearScopedCart,
  readScopedCart,
  writeScopedCart,
} from '../../features/supplier-procurement/store/cartPersistence';
import {
  addFarmerCartItem,
  clearFarmerCart,
  decrementFarmerCartItem,
  hydrateFarmerCart,
  incrementFarmerCartItem,
  removeFarmerCartItem,
  setFarmerCartItemQuantity,
} from '../../features/farmer-purchases/store/farmerPurchaseCartSlice';
import {
  clearFarmerScopedCart,
  readFarmerScopedCart,
  writeFarmerScopedCart,
} from '../../features/farmer-purchases/store/farmerPurchaseCartPersistence';

const cartPersistenceListener = createListenerMiddleware();

cartPersistenceListener.startListening({
  matcher: isAnyOf(
    addCartItem,
    setCartItemQuantity,
    incrementCartItem,
    decrementCartItem,
    removeCartItem,
    clearCart,
    applyValidatedCart
  ),
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    const fpcId = state.auth.activeFpcId;
    const userId = state.auth.currentUser?.userId;
    writeScopedCart(fpcId, userId, state.supplierProcurementCart.items);
  },
});

cartPersistenceListener.startListening({
  matcher: isAnyOf(
    addFarmerCartItem,
    setFarmerCartItemQuantity,
    incrementFarmerCartItem,
    decrementFarmerCartItem,
    removeFarmerCartItem,
    clearFarmerCart
  ),
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    const fpcId = state.auth.activeFpcId;
    const userId = state.auth.currentUser?.userId;
    writeFarmerScopedCart(fpcId, userId, state.farmerPurchaseCart.items);
  },
});

cartPersistenceListener.startListening({
  predicate: (action) => action.type === 'auth/loggedOut',
  effect: () => {
    clearScopedCart();
    clearFarmerScopedCart();
  },
});

cartPersistenceListener.startListening({
  predicate: (action) => action.type === 'auth/setActiveFpc',
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    const fpcId = state.auth.activeFpcId;
    const userId = state.auth.currentUser?.userId;
    const restored = readScopedCart(fpcId, userId);
    if (restored.length > 0) {
      api.dispatch(hydrateCart(restored));
    }
    const restoredFarmerCart = readFarmerScopedCart(fpcId, userId);
    if (restoredFarmerCart.length > 0) {
      api.dispatch(hydrateFarmerCart(restoredFarmerCart));
    }
  },
});

cartPersistenceListener.startListening({
  matcher: purchaseOrdersApi.endpoints.validateCart.matchFulfilled,
  effect: (action, api) => {
    api.dispatch(applyValidatedCart(action.payload));
  },
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore Date or specific offline payload fields if necessary
        ignoredActions: ['sync/syncCompleted'],
      },
    })
      .prepend(cartPersistenceListener.middleware)
      .concat(baseApi.middleware, geocodingApi.middleware, ifscApi.middleware, rtkQueryErrorMiddleware),
  devTools: import.meta.env.DEV,
});

// Enables refetchOnFocus and refetchOnReconnect behaviors for RTK Query
setupListeners(store.dispatch);

export type AppDispatch = typeof store.dispatch;
export type { RootState } from './rootReducer';
