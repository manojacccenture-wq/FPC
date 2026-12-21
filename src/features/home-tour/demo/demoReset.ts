import {
  INITIAL_DEMO_COMMODITIES,
  INITIAL_DEMO_ORDERS,
  INITIAL_DEMO_PRODUCTS,
  INITIAL_DEMO_STORES,
  INITIAL_DEMO_SUPPLIERS,
} from './demoData';
import type { Flow03DemoState } from './demo.types';

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Pure deep-clone factory producing a fresh, isolated in-memory Flow 03 demo state.
 */
export function createInitialFlow03DemoState(): Flow03DemoState {
  return {
    activeView: 'manage',
    stores: cloneValue([...INITIAL_DEMO_STORES]),
    suppliers: cloneValue([...INITIAL_DEMO_SUPPLIERS]),
    commodities: cloneValue([...INITIAL_DEMO_COMMODITIES]),
    products: cloneValue([...INITIAL_DEMO_PRODUCTS]),
    cart: [],
    selectedSupplierId: INITIAL_DEMO_SUPPLIERS[0].id,
    selectedStoreId: INITIAL_DEMO_STORES[0].id,
    expectedDeliveryDate: '2026-12-28',
    remarks: '',
    orders: cloneValue([...INITIAL_DEMO_ORDERS]),
    activeDocumentOrderId: INITIAL_DEMO_ORDERS[0].id,
    latestGrnId: null,
    nextProductSeq: 5,
    nextPoSeq: 2,
    nextGrnSeq: 1,
    simulatedEvents: [],
  };
}
