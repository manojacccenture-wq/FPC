import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Props of a lazily imported page, taken from its default export.
 * Modules that expose only a named export are treated as prop-less.
 */
type ModuleProps<M> = M extends { default: ComponentType<infer P> } ? P : Record<string, never>;

/**
 * Enhanced React.lazy with automatic single-retry on transient chunk load failure.
 * Supports both default exports and named export mappings without any-types.
 *
 * The returned component keeps the props of the module's default export, so
 * role-specific routes can render the same page with `readOnly` / `basePath`.
 */
export function lazyWithRetry<M extends Record<string, unknown>>(
  factory: () => Promise<M>,
  namedExport?: string
): LazyExoticComponent<ComponentType<ModuleProps<M>>> {
  return lazy(async () => {
    const load = async () => {
      const module = await factory();
      if (namedExport && !('default' in module)) {
        return {
          default: module[namedExport] as ComponentType<ModuleProps<M>>,
        };
      }
      return module as unknown as { default: ComponentType<ModuleProps<M>> };
    };

    try {
      return await load();
    } catch (error) {
      console.warn('Chunk load error, retrying import once...', error);
      return await load();
    }
  });
}
