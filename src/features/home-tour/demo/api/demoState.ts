import { createInitialDemoState, type DemoState } from '../demoFixtures';

export let state: DemoState = createInitialDemoState();
const unhandled: string[] = [];

export function resetDemoState(): void {
  state = createInitialDemoState();
  unhandled.length = 0;
}

export function recordUnhandled(entry: string): void {
  unhandled.push(entry);
}

export function getDemoState(): DemoState {
  return state;
}

export function getUnhandledDemoRequests(): string[] {
  return [...unhandled];
}
