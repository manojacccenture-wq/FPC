import type { FetchArgs } from '@reduxjs/toolkit/query';

type DemoApiBackendModule = typeof import('./demoApiBackend');
type DemoResult = ReturnType<DemoApiBackendModule['handleDemoApiRequest']>;

let loadedModule: DemoApiBackendModule | null = null;
let loadingPromise: Promise<DemoApiBackendModule> | null = null;

async function loadDemoApiBackend(): Promise<DemoApiBackendModule> {
  if (loadedModule) return loadedModule;
  if (!loadingPromise) {
    loadingPromise = import('./demoApiBackend')
      .then((mod) => {
        loadedModule = mod;
        return mod;
      })
      .finally(() => {
        loadingPromise = null;
      });
  }
  return loadingPromise;
}

export async function handleDemoApiRequestLazy(args: string | FetchArgs): Promise<DemoResult> {
  const mod = await loadDemoApiBackend();
  return mod.handleDemoApiRequest(args);
}

export function resetDemoApiBackendIfLoaded(): void {
  if (loadedModule) {
    loadedModule.resetDemoApiBackend();
    return;
  }
  if (loadingPromise) {
    void loadingPromise.then((mod) => mod.resetDemoApiBackend());
  }
}
