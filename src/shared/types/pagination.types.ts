export type SortDirection = 'asc' | 'desc';

export interface PaginationParams {
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: SortDirection;
  sortDescending?: boolean;
  thenBy?: string;
  thenDirection?: SortDirection;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  firstItemIndex?: number;
  lastItemIndex?: number;
}
