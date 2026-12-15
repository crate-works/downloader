import { z } from 'zod';
import { collator, type SortOption } from '#/lib/sort.ts';
import type { Capabilities, DateRange, FacetFilters, Facets, FacetValue, RequestFilters, SearchRequest, SortOrder } from '#/shared/types/index.ts';

const RESERVED_PARAMS: readonly string[] = ['q', 'page', 'pageSize', 'sort', 'order', 'id'];

export const linkedEntityParam = z.string().min(1).optional().catch(undefined);

const FACET_TYPES = ['string', 'boolean', 'date'] as const;

type FacetType = (typeof FACET_TYPES)[number];

export type DeclaredFacet = { key: string; label: string; type: FacetType; maxSize?: number };

const isFacetType = (type: string | undefined): type is FacetType => FACET_TYPES.includes(type as FacetType);

// The archive only resizes string facets.
export const declaredFacets = (capabilities: Capabilities): DeclaredFacet[] =>
  Object.entries(capabilities.search.facets).flatMap(([key, facet]) => {
    const type = capabilities.search.filters[key]?.type;

    if (!isFacetType(type) || RESERVED_PARAMS.includes(key)) {
      return [];
    }

    const max = capabilities.search.facetSize?.max;

    return [{ key, label: facet.label ?? key, type, ...(type === 'string' && max !== undefined ? { maxSize: max } : {}) }];
  });

const isScalar = (value: unknown): value is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof value);

const isYear = (value: string) => /^\d{4}$/.test(value);

const toValues = (param: unknown): string[] => {
  const values = Array.isArray(param) ? param : [param];

  return values.filter(isScalar).map(String);
};

// Used both ways: URL params → Filters, and Filters → URL params.
export const declaredFilters = (facets: DeclaredFacet[], params: Record<string, unknown>): FacetFilters => {
  const filters: FacetFilters = {};

  for (const { key, type } of facets) {
    const values = toValues(params[key]).filter((value) => type !== 'date' || isYear(value));
    if (values.length > 0) {
      filters[key] = values;
    }
  }

  return filters;
};

export const toggleValue = (values: string[], value: string): string[] => (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);

// Labels for selected values a later response leaves out.
export const rememberFacetValues = (known: Facets, seen: Facets | undefined): Facets => {
  let remembered = known;

  for (const [key, values] of Object.entries(seen ?? {})) {
    const knownValues = remembered[key] ?? [];
    const labels = new Map(knownValues.map(({ name, label }) => [name, label]));
    const changed = values.filter(({ name, label }) => !labels.has(name) || labels.get(name) !== label);

    if (changed.length > 0) {
      const changedNames = new Set(changed.map(({ name }) => name));
      remembered = { ...remembered, [key]: [...knownValues.filter(({ name }) => !changedNames.has(name)), ...changed] };
    }
  }

  return remembered;
};

const withMissingSelected = (values: FacetValue[], selected: string[], known: FacetValue[] = []): FacetValue[] => {
  const names = new Set(values.map(({ name }) => name));

  return [
    ...values,
    ...selected.filter((name) => !names.has(name)).map((name) => ({ name, count: 0, label: known.find((value) => value.name === name)?.label })),
  ];
};

type FacetValueRow = { name: string; count: number; text: string; searchText: string };

const compareText = (a: FacetValueRow, b: FacetValueRow) => collator.compare(a.text, b.text);

export const facetValueDisplay = (values: FacetValue[], selected: string[], known?: FacetValue[]): FacetValueRow[] => {
  const rows = withMissingSelected(values, selected, known).map(({ name, count, label }) => {
    const text = label ?? name;

    return { name, count, text, searchText: text.toLowerCase() };
  });

  return [...rows.filter(({ name }) => selected.includes(name)).sort(compareText), ...rows.filter(({ name }) => !selected.includes(name)).sort(compareText)];
};

export const facetValueText = (values: FacetValue[] | undefined, name: string): string => values?.find((value) => value.name === name)?.label ?? name;

type ShowMoreButton = { action: 'reveal'; hidden: number } | { action: 'load' } | { action: 'fewer' } | undefined;

export const showMoreButton = ({
  loaded,
  initialVisible,
  isShowingAll,
  canLoadMore,
}: {
  loaded: number;
  initialVisible: number;
  isShowingAll: boolean;
  canLoadMore: boolean;
}): ShowMoreButton => {
  const hidden = loaded - initialVisible;

  if (!isShowingAll && hidden > 0) {
    return { action: 'reveal', hidden };
  }
  if (canLoadMore) {
    return { action: 'load' };
  }
  if (hidden > 0) {
    return { action: 'fewer' };
  }

  return undefined;
};

export const RELEVANCE = 'relevance';

export const declaredSorts = (capabilities: Capabilities): SortOption<string>[] => [
  { value: RELEVANCE, label: 'Relevance' },
  ...Object.entries(capabilities.search.sorts)
    .filter(([key]) => key !== RELEVANCE)
    .map(([key, sort]) => ({ value: key, label: sort.label ?? key })),
];

export type SortState = { sort: string; order: SortOrder };

export const sortFromSearchParams = (capabilities: Capabilities, params: Record<string, unknown>): SortState => {
  const { sort, order } = params;

  return {
    sort: typeof sort === 'string' && sort !== RELEVANCE && Object.hasOwn(capabilities.search.sorts, sort) ? sort : RELEVANCE,
    order: order === 'desc' ? 'desc' : 'asc',
  };
};

// Relevance has no direction, but the URL keeps it so the next Sort picked uses it.
export const sortSearchParams = ({ sort, order }: SortState): { sort?: string; order?: SortOrder } => ({
  ...(sort === RELEVANCE ? {} : { sort }),
  ...(order === 'desc' ? { order } : {}),
});

export const sortRequest = ({ sort, order }: SortState): { sort?: string; order?: SortOrder } => (sort === RELEVANCE ? {} : { sort, order });

export const yearToRange = (year: string): DateRange => ({ gte: `${year}-01-01`, lte: `${year}-12-31` });

export const toRequestFilters = (facets: DeclaredFacet[], filters: FacetFilters): RequestFilters => {
  const dateKeys = new Set(facets.filter(({ type }) => type === 'date').map(({ key }) => key));

  return Object.fromEntries(Object.entries(filters).map(([key, values]) => [key, dateKeys.has(key) ? values.map(yearToRange) : values]));
};

export type Decade = { name: string; count: number; selection: 'all' | 'some' | 'none'; years: { name: string; count: number }[] };

const decadeOf = (year: string) => Math.floor(Number(year) / 10) * 10;

export const groupByDecade = (values: FacetValue[], selected: string[]): Decade[] => {
  const years = withMissingSelected(values, selected)
    .filter(({ name }) => isYear(name))
    .map(({ name, count }) => ({ name, count }));

  const byDecade = new Map<number, { name: string; count: number }[]>();
  for (const year of years) {
    const decade = decadeOf(year.name);
    byDecade.set(decade, [...(byDecade.get(decade) ?? []), year]);
  }

  return [...byDecade.entries()]
    .sort(([a], [b]) => b - a)
    .map(([decade, decadeYears]) => {
      const selectedCount = decadeYears.filter(({ name }) => selected.includes(name)).length;

      return {
        name: `${decade}s`,
        count: decadeYears.reduce((sum, { count }) => sum + count, 0),
        selection: selectedCount === 0 ? 'none' : selectedCount === decadeYears.length ? 'all' : 'some',
        years: decadeYears.sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
};

export const toggleDecade = (selected: string[], decade: Decade): string[] => {
  const decadeYears = decade.years.map(({ name }) => name);

  return decadeYears.every((year) => selected.includes(year))
    ? selected.filter((year) => !decadeYears.includes(year))
    : [...selected, ...decadeYears.filter((year) => !selected.includes(year))];
};

export type ShowMoreBaseRequest = Pick<SearchRequest, 'query' | 'filters'>;

export const showMoreRequest = (facet: DeclaredFacet, incompleteFacets: string[] | undefined, request: ShowMoreBaseRequest) => {
  if (facet.maxSize === undefined || !incompleteFacets?.includes(facet.key)) {
    return undefined;
  }

  return { ...request, limit: 0, facetSize: { [facet.key]: facet.maxSize } };
};
