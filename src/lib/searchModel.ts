import type { SortOption } from '#/lib/sort.ts';
import type { Capabilities, DateRange, FacetBucket, FacetFilters, RequestFilters } from '#/shared/types/index.ts';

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

const isScalar = (value: unknown): value is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof value);

const isYear = (value: string) => /^\d{4}$/.test(value);

const toValues = (param: unknown): string[] => {
  const values = Array.isArray(param) ? param : [param];

  return values.filter(isScalar).map(String);
};

export const filtersFromSearchParams = (capabilities: Capabilities, params: Record<string, unknown>): FacetFilters => {
  const filters: FacetFilters = {};

  for (const { key, type } of declaredFacets(capabilities)) {
    const values = toValues(params[key]).filter((value) => type !== 'date' || isYear(value));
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

export const yearToRange = (year: string): DateRange => ({ gte: `${year}-01-01`, lte: `${year}-12-31` });

export const toRequestFilters = (facets: DeclaredFacet[], filters: FacetFilters): RequestFilters =>
  Object.fromEntries(
    Object.entries(filters).map(([key, values]) => {
      const isDate = facets.some((facet) => facet.key === key && facet.type === 'date');

      return [key, isDate ? values.map(yearToRange) : values];
    }),
  );

export type DecadeSelection = 'all' | 'some' | 'none';

export type Decade = { name: string; count: number; selection: DecadeSelection; years: { name: string; count: number }[] };

const decadeOf = (year: string) => Math.floor(Number(year) / 10) * 10;

export const groupByDecade = (buckets: FacetBucket[], selected: string[]): Decade[] => {
  const years = buckets.filter(({ name }) => isYear(name)).map(({ name, count }) => ({ name, count }));
  const missing = selected.filter((name) => isYear(name) && !years.some((year) => year.name === name)).map((name) => ({ name, count: 0 }));

  const byDecade = new Map<number, { name: string; count: number }[]>();
  for (const year of [...years, ...missing]) {
    const decade = decadeOf(year.name);
    byDecade.set(decade, [...(byDecade.get(decade) ?? []), year]);
  }

  return [...byDecade.entries()]
    .sort(([a], [b]) => b - a)
    .map(([decade, decadeYears]) => {
      const selectedCount = decadeYears.filter(({ name }) => selected.includes(name)).length;
      const selection: DecadeSelection = selectedCount === 0 ? 'none' : selectedCount === decadeYears.length ? 'all' : 'some';

      return {
        name: `${decade}s`,
        count: decadeYears.reduce((sum, { count }) => sum + count, 0),
        selection,
        years: decadeYears.sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
};

// The archive only resizes string facets.
export const showMoreRequest = <T extends object>(request: T, facet: string, capabilities: Capabilities, incompleteFacets: string[] | undefined) => {
  const max = capabilities.search.facetSize?.max;

  if (max === undefined || !incompleteFacets?.includes(facet) || capabilities.search.filters[facet]?.type !== 'string') {
    return undefined;
  }

  return { ...request, limit: 0, facetSize: { [facet]: max } };
};
