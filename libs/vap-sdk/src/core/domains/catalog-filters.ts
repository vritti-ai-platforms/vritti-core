import type { ListingFilterSelection } from './catalog.js';

const RANGE = '..';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// The query keys a listing page uses for itself, which are never property codes
export const LISTING_PAGE_PARAMS = ['page', 'perPage', 'sort'] as const;

type SearchParams = URLSearchParams | Record<string, string | string[] | undefined>;

function entriesOf(params: SearchParams): [string, string][] {
  if (params instanceof URLSearchParams) return [...params.entries()];
  return Object.entries(params).flatMap(([key, value]): [string, string][] => {
    if (value === undefined) return [];
    return (Array.isArray(value) ? value : [value]).map((entry) => [key, entry]);
  });
}

// Reads a listing page's filters from its address: `brand=a,b` picks values, `pack-size=0.25..1` is a number range in
// the filter's unit, `best-before=2027-01-01..2027-06-30` a date range, and either end of a range may be left open
export function listingFiltersFromSearchParams(
  params: SearchParams,
  options: { reserved?: readonly string[] } = {},
): ListingFilterSelection[] {
  const reserved = new Set<string>(options.reserved ?? LISTING_PAGE_PARAMS);
  const selections = new Map<string, ListingFilterSelection>();
  for (const [code, raw] of entriesOf(params)) {
    if (reserved.has(code) || raw === '') continue;
    const selection = selections.get(code) ?? { code };
    selections.set(code, selection);
    if (raw.includes(RANGE)) {
      const [low = '', high = ''] = raw.split(RANGE);
      const dated = [low, high].some((end) => DATE.test(end));
      if (low !== '') selection[dated ? 'from' : 'min'] = low;
      if (high !== '') selection[dated ? 'to' : 'max'] = high;
      continue;
    }
    selection.values = [...(selection.values ?? []), ...raw.split(',').filter((key) => key !== '')];
  }
  return [...selections.values()].filter(
    (selection) =>
      (selection.values !== undefined && selection.values.length > 0) ||
      selection.min !== undefined ||
      selection.max !== undefined ||
      selection.from !== undefined ||
      selection.to !== undefined,
  );
}

// Writes filters into the form listingFiltersFromSearchParams reads back
export function listingFiltersToSearchParams(selections: ListingFilterSelection[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const selection of selections) {
    const keys = [...(selection.values ?? []), ...(selection.is === undefined ? [] : [String(selection.is)])];
    if (keys.length > 0) params.append(selection.code, keys.join(','));
    if (selection.min !== undefined || selection.max !== undefined) {
      params.append(selection.code, `${selection.min ?? ''}${RANGE}${selection.max ?? ''}`);
    }
    if (selection.from !== undefined || selection.to !== undefined) {
      params.append(selection.code, `${selection.from ?? ''}${RANGE}${selection.to ?? ''}`);
    }
  }
  return params;
}
