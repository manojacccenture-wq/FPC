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
  predicate: (action) => action.type === 'auth/loggedOut',
  effect: () => {
    clearScopedCart();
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
