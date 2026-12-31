import type { DemoResult, ParsedRequest } from './demoApiTypes';
import { state } from './demoState';
import { ok } from './demoResponse';
import { includesText, queryText, toNumber } from './demoRequest';

export function handleLocations(req: ParsedRequest): DemoResult | null {
  const { method, path, query } = req;
  let m: RegExpMatchArray | null;
  if (method === 'GET' && path === '/locations/states') {
    return ok(state.states);
  }
  if ((m = path.match(/^\/locations\/states\/(\d+)\/districts$/)) && method === 'GET') {
    return ok(state.districts[Number(m![1])] ?? []);
  }
  if ((m = path.match(/^\/locations\/districts\/(\d+)\/villages$/)) && method === 'GET') {
    const search = queryText(query, 'search');
    let items = state.villages[Number(m![1])] ?? [];
    if (search) items = items.filter((v) => includesText(v.name, search));
    const page = Math.max(1, toNumber(query.get('page'), 1));
    const pageSize = Math.max(1, toNumber(query.get('pageSize'), 50));
    const totalCount = items.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const start = (page - 1) * pageSize;
    const pageItems = items.slice(start, start + pageSize);
    return ok({
      items: pageItems,
      totalCount,
      pageNumber: page,
      pageSize,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
      firstItemIndex: totalCount === 0 ? 0 : start + 1,
      lastItemIndex: start + pageItems.length,
    });
  }
  return null;
}
