import { describe, expect, it } from 'vitest';
import {
  createInitialStoreManagementState,
  storeManagementReducer,
  type StoreManagementState,
} from './useStoreManagementState';
import type { StoreListItemDto } from '../types/store.types';

const makeStore = (id: string, storeName = 'Jajpur Central'): StoreListItemDto => ({
  id,
  fpcId: 'fpc-1',
  fpcName: 'Green Valley FPC',
  storeCode: 'STR-001',
  storeName,
  storeType: 'Retail',
  addressLine: 'Plot 18, Market Road',
  state: 'Odisha',
  district: 'Jajpur',
  pinCode: '755001',
  managerName: 'Ramesh Sahu',
  contactNumber: '9437011224',
  email: 'jajpur@greenvalleyfpc.in',
  openingDate: '2026-11-01',
  status: 'Active',
  totalSales: 0,
  inventoryItems: 0,
  createdAtUtc: '2026-11-06T05:10:00Z',
});

const baseState = (patch: Partial<StoreManagementState> = {}): StoreManagementState => ({
  ...createInitialStoreManagementState(),
  ...patch,
});

describe('storeManagementReducer', () => {
  it('creates an empty filter state with the current year-month', () => {
    const state = createInitialStoreManagementState();
    expect(state.filters.search).toBe('');
    expect(state.filters.status).toBe('');
    expect(state.filters.district).toBe('');
    expect(state.filters.storeType).toBe('');
    expect(state.filters.yearMonth).toMatch(/^\d{4}-\d{2}$/);
    expect(state.storeToDelete).toBeNull();
    expect(state.historyBlockedStore).toBeNull();
    expect(state.feedbackError).toBeNull();
  });

  it('updates only the filters included in the patch', () => {
    const state = storeManagementReducer(baseState(), {
      type: 'FILTER_CHANGED',
      patch: { status: 'Inactive', district: 'Jajpur' },
    });

    expect(state.filters).toMatchObject({
      search: '',
      status: 'Inactive',
      district: 'Jajpur',
      storeType: '',
    });
    expect(state.filters.yearMonth).toMatch(/^\d{4}-\d{2}$/);
  });

  it('keeps a previous error banner while the delete confirmation opens', () => {
    const store = makeStore('store-1');
    const state = storeManagementReducer(
      baseState({ feedbackError: 'Unable to delete store. Please try again.' }),
      { type: 'DELETE_REQUESTED', store }
    );

    expect(state.storeToDelete).toBe(store);
    expect(state.feedbackError).toBe('Unable to delete store. Please try again.');
  });

  it('closes the delete confirmation on cancel', () => {
    const state = storeManagementReducer(baseState({ storeToDelete: makeStore('store-1') }), {
      type: 'DELETE_CANCELLED',
    });

    expect(state.storeToDelete).toBeNull();
  });

  it('returns the same state when cancelling an already closed confirmation', () => {
    const current = baseState();
    expect(storeManagementReducer(current, { type: 'DELETE_CANCELLED' })).toBe(current);
  });

  it('clears the error banner when the delete starts', () => {
    const store = makeStore('store-1');
    const state = storeManagementReducer(
      baseState({ storeToDelete: store, feedbackError: 'Old error' }),
      { type: 'DELETE_STARTED' }
    );

    expect(state.feedbackError).toBeNull();
    expect(state.storeToDelete).toBe(store);
  });

  it('closes the delete confirmation on success', () => {
    const state = storeManagementReducer(baseState({ storeToDelete: makeStore('store-1') }), {
      type: 'DELETE_SUCCEEDED',
    });

    expect(state.storeToDelete).toBeNull();
    expect(state.historyBlockedStore).toBeNull();
    expect(state.feedbackError).toBeNull();
  });

  it('opens the history dialog and closes the delete dialog when the store has history', () => {
    const store = makeStore('store-1');
    const state = storeManagementReducer(
      baseState({
        storeToDelete: store,
        feedbackError: 'Old error',
      }),
      { type: 'DELETE_FAILED', store, hasHistory: true, message: 'STORE_HAS_HISTORY' }
    );

    expect(state.storeToDelete).toBeNull();
    expect(state.historyBlockedStore).toBe(store);
    expect(state.feedbackError).toBeNull();
  });

  it('shows the API message when a delete fails without history', () => {
    const store = makeStore('store-1');
    const state = storeManagementReducer(baseState({ storeToDelete: store }), {
      type: 'DELETE_FAILED',
      store,
      hasHistory: false,
      message: 'Store is locked by a pending audit.',
    });

    expect(state.storeToDelete).toBeNull();
    expect(state.historyBlockedStore).toBeNull();
    expect(state.feedbackError).toBe('Store is locked by a pending audit.');
  });

  it('falls back to the default delete message when the API sends none', () => {
    const store = makeStore('store-1');
    const state = storeManagementReducer(baseState({ storeToDelete: store }), {
      type: 'DELETE_FAILED',
      store,
      hasHistory: false,
      message: null,
    });

    expect(state.feedbackError).toBe('Unable to delete store. Please try again.');
  });

  it('closes the history dialog on dismiss', () => {
    const state = storeManagementReducer(
      baseState({ historyBlockedStore: makeStore('store-1') }),
      { type: 'HISTORY_DIALOG_CLOSED' }
    );

    expect(state.historyBlockedStore).toBeNull();
  });

  it('returns the same state when the history dialog is already closed', () => {
    const current = baseState();
    expect(storeManagementReducer(current, { type: 'HISTORY_DIALOG_CLOSED' })).toBe(current);
  });

  it('closes the history dialog after a successful deactivation', () => {
    const state = storeManagementReducer(
      baseState({ historyBlockedStore: makeStore('store-1'), feedbackError: 'Old error' }),
      { type: 'DEACTIVATE_SUCCEEDED' }
    );

    expect(state.historyBlockedStore).toBeNull();
    expect(state.feedbackError).toBe('Old error');
  });

  it('closes the history dialog and shows the API message when deactivation fails', () => {
    const state = storeManagementReducer(
      baseState({ historyBlockedStore: makeStore('store-1') }),
      { type: 'DEACTIVATE_FAILED', message: 'Store is already inactive.' }
    );

    expect(state.historyBlockedStore).toBeNull();
    expect(state.feedbackError).toBe('Store is already inactive.');
  });

  it('falls back to the default deactivation message when the API sends none', () => {
    const state = storeManagementReducer(
      baseState({ historyBlockedStore: makeStore('store-1') }),
      { type: 'DEACTIVATE_FAILED', message: null }
    );

    expect(state.feedbackError).toBe('Unable to deactivate store.');
  });
});
