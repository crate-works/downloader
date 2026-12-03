import type { SortOption } from '#/lib/sort.ts';
import type { Capabilities, FacetBucket, FacetFilters } from '#/shared/types/index.ts';

export const RESERVED_PARAMS: readonly string[] = ['q', 'page', 'pageSize', 'sort', 'order'];

const FACET_TYPES = ['string', 'boolean', 'date'] as const;

type FacetType = (typeof FACET_TYPES)[number];

export type DeclaredFacet = { key: string; label: string; type: FacetType };

const isFacetType = (type: string | undefined): type is FacetType => FACET_TYPES.includes(type as FacetType);

export const declaredFacets = (capabilities: Capabilities): DeclaredFacet[] =>
  Object.entries(capabilities.search.facets).flatMap(([key, facet]) => {
    const type = capabilities.search.filters[key]?.type;

    if (!isFacetType(type) || RESERVED_PARAMS.includes(key)) {
      return [];
    }

    return [{ key, label: facet.label ?? key, type }];
  });

// Date Filters are dropped until requests send them as year ranges.
const filterableFacetKeys = (capabilities: Capabilities): string[] =>
  declaredFacets(capabilities)
    .filter((facet) => facet.type !== 'date')
    .map((facet) => facet.key);

const isScalar = (value: unknown): value is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof value);

const toValues = (param: unknown): string[] => {
  const values = Array.isArray(param) ? param : [param];

  return values.filter(isScalar).map(String);
};

export const filtersFromSearchParams = (capabilities: Capabilities, params: Record<string, unknown>): FacetFilters => {
  const filters: FacetFilters = {};

  for (const key of filterableFacetKeys(capabilities)) {
    const values = toValues(params[key]);
    if (values.length > 0) {
      filters[key] = values;
    }
  }

  return filters;
};

export const filtersToSearchParams = (capabilities: Capabilities, filters: FacetFilters): Record<string, string[]> =>
  filtersFromSearchParams(capabilities, filters);

export type FacetValue = { name: string; count: number; text: string };

const compareText = (a: FacetValue, b: FacetValue) => a.text.localeCompare(b.text, undefined, { sensitivity: 'base' });

export const facetValueDisplay = (buckets: FacetBucket[], selected: string[]): FacetValue[] => {
  const missing = selected.filter((name) => !buckets.some((bucket) => bucket.name === name)).map((name) => ({ name, count: 0, text: name }));
  const values = [...buckets.map(({ name, count, label }) => ({ name, count, text: label ?? name })), ...missing];

  return [
    ...values.filter(({ name }) => selected.includes(name)).sort(compareText),
    ...values.filter(({ name }) => !selected.includes(name)).sort(compareText),
  ];
};

export const facetValueText = (buckets: FacetBucket[] | undefined, name: string): string => buckets?.find((bucket) => bucket.name === name)?.label ?? name;

export const RELEVANCE = 'relevance';

export const declaredSorts = (capabilities: Capabilities): SortOption<string>[] => [
  { value: RELEVANCE, label: 'Relevance' },
  ...Object.entries(capabilities.sorts)
    .filter(([key]) => key !== RELEVANCE)
    .map(([key, sort]) => ({ value: key, label: sort.label ?? key })),
];

export type SortOrder = 'asc' | 'desc';

export type SortState = { sort: string; order: SortOrder };

export const sortFromSearchParams = (capabilities: Capabilities, params: Record<string, unknown>): SortState => {
  const { sort, order } = params;

  return {
    sort: typeof sort === 'string' && sort !== RELEVANCE && Object.hasOwn(capabilities.sorts, sort) ? sort : RELEVANCE,
    order: order === 'desc' ? 'desc' : 'asc',
  };
};

// The URL holds the API's own `sort`/`order`, so this serves both the URL and the request.
export const sortParams = ({ sort, order }: SortState): { sort?: string; order?: SortOrder } => (sort === RELEVANCE ? {} : { sort, order });
