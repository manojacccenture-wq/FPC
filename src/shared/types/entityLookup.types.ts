import type { SelectOption } from '../components/Select';
import type { PagedResult } from './pagination.types';

export interface EntityLookupOption<TItem = unknown> extends SelectOption {
  description?: string;
  badge?: string;
  raw?: TItem;
}

export interface EntityLookupFetchArgs {
  search?: string;
  pageNumber: number;
  pageSize: number;
}

export interface EntityLookupFetchHandle<TItem> {
  unwrap: () => Promise<PagedResult<TItem>>;
  abort?: () => void;
}

export type EntityLookupLoadTrigger = 'onOpen' | 'onSearch';

export type EntityLookupStatus = 'idle' | 'loading' | 'loadingMore' | 'success' | 'error';

export interface EntityLookupState<TItem> {
  isOpen: boolean;
  searchText: string;
  committedSearch: string;
  items: ReadonlyArray<TItem>;
  options: ReadonlyArray<EntityLookupOption<TItem>>;
  pageNumber: number;
  totalCount: number;
  hasNextPage: boolean;
  status: EntityLookupStatus;
  error: string | null;
  failedPage: number | null;
  selectedOption: EntityLookupOption<TItem> | null;
  hasLoadedOnce: boolean;
}

export interface EntityLookupConfig<TItem> {
  /** Minimum trimmed characters required before issuing a server search (0 allows browse-on-open). */
  minSearchLength?: number;
  /** Number of items fetched per page. Default: 20. */
  pageSize?: number;
  /** Search debounce interval in ms. Default: 300. */
  debounceMs?: number;
  /** Controls whether opening the dropdown fetches page 1 immediately or waits for search input. */
  loadTrigger?: EntityLookupLoadTrigger;
  /** Maps a lightweight DTO into a Select-compatible option. */
  mapOption: (item: TItem) => EntityLookupOption<TItem>;
  /** Triggers the lazy RTK Query endpoint and returns an abortable handle. */
  fetchPage: (args: EntityLookupFetchArgs) => EntityLookupFetchHandle<TItem>;
}
