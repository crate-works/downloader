import { describe, expect, it } from 'vitest';
import type { Capabilities } from '#/shared/types/index.ts';
import {
  type Decade,
  type DeclaredFacet,
  declaredFacets,
  declaredFilters,
  declaredSorts,
  facetValueDisplay,
  facetValueText,
  groupByDecade,
  rememberFacetValues,
  showMoreButton,
  showMoreRequest,
  sortFromSearchParams,
  sortRequest,
  sortSearchParams,
  toggleDecade,
  toggleValue,
  toRequestFilters,
  yearToRange,
} from './searchModel.ts';

const capabilities = (facets: Capabilities['search']['facets'], filters: Capabilities['search']['filters']): Capabilities => ({
  search: { sorts: {}, facets, filters },
});

describe('declaredFacets', () => {
  it('lists facets in declared order with their labels and filter types', () => {
    const caps = capabilities(
      { rootCollection: { label: 'Root collection' }, entity_type: { label: 'Entity type' }, inLanguage: { label: 'Language' } },
      { inLanguage: { type: 'string' }, rootCollection: { type: 'string' }, entity_type: { type: 'string' } },
    );

    expect(declaredFacets(caps)).toEqual([
      { key: 'rootCollection', label: 'Root collection', type: 'string' },
      { key: 'entity_type', label: 'Entity type', type: 'string' },
      { key: 'inLanguage', label: 'Language', type: 'string' },
    ]);
  });

  it('falls back to the key when a facet has no label', () => {
    const caps = capabilities({ license: {} }, { license: { type: 'string' } });

    expect(declaredFacets(caps)).toEqual([{ key: 'license', label: 'license', type: 'string' }]);
  });

  it('recognises boolean and date facets', () => {
    const caps = capabilities({ hasAudio: {}, originatedOn: { label: 'Date originated' } }, { hasAudio: { type: 'boolean' }, originatedOn: { type: 'date' } });

    expect(declaredFacets(caps).map((facet) => facet.type)).toEqual(['boolean', 'date']);
  });

  it('leaves out facets of an unknown or missing filter type', () => {
    const caps = capabilities({ location: {}, mystery: {}, inLanguage: {} }, { location: { type: 'geo' }, inLanguage: { type: 'string' } });

    expect(declaredFacets(caps).map((facet) => facet.key)).toEqual(['inLanguage']);
  });

  it('gives string facets the declared maximum facet size', () => {
    const caps: Capabilities = {
      search: {
        sorts: {},
        facets: { inLanguage: {}, hasAudio: {}, originatedOn: {} },
        filters: { inLanguage: { type: 'string' }, hasAudio: { type: 'boolean' }, originatedOn: { type: 'date' } },
        facetSize: { default: 10, max: 10000 },
      },
    };

    expect(declaredFacets(caps).map(({ key, maxSize }) => [key, maxSize])).toEqual([
      ['inLanguage', 10000],
      ['hasAudio', undefined],
      ['originatedOn', undefined],
    ]);
  });

  it('gives no maximum facet size when the archive declares none', () => {
    const caps = capabilities({ inLanguage: {} }, { inLanguage: { type: 'string' } });

    expect(declaredFacets(caps)[0]).not.toHaveProperty('maxSize');
  });

  it.each(['q', 'page', 'pageSize', 'sort', 'order'])('leaves out a facet whose key clashes with the %s route param', (key) => {
    const caps = capabilities({ [key]: {}, inLanguage: {} }, { [key]: { type: 'string' }, inLanguage: { type: 'string' } });

    expect(declaredFacets(caps).map((facet) => facet.key)).toEqual(['inLanguage']);
  });
});

describe('declaredFilters', () => {
  const facets = declaredFacets(
    capabilities(
      { inLanguage: { label: 'Language' }, hasAudio: {}, license: {} },
      { inLanguage: { type: 'string' }, hasAudio: { type: 'boolean' }, license: { type: 'string' } },
    ),
  );

  it('reads Filters for declared facets', () => {
    expect(declaredFilters(facets, { q: 'bislama', page: 2, inLanguage: ['bis', 'tpi'], hasAudio: ['true'] })).toEqual({
      inLanguage: ['bis', 'tpi'],
      hasAudio: ['true'],
    });
  });

  it('drops undeclared Filter keys', () => {
    expect(declaredFilters(facets, { countries: ['Vanuatu'], inLanguage: ['bis'] })).toEqual({ inLanguage: ['bis'] });
  });

  it('accepts a single hand-edited value as a one-value Filter', () => {
    expect(declaredFilters(facets, { license: 'cc-by', hasAudio: true })).toEqual({ license: ['cc-by'], hasAudio: ['true'] });
  });

  it('ignores empty and malformed values', () => {
    expect(declaredFilters(facets, { inLanguage: [], license: { nested: 1 }, hasAudio: null })).toEqual({});
  });

  it('keeps only declared, non-empty Filters when writing them back', () => {
    expect(declaredFilters(facets, { inLanguage: ['bis'], license: [], countries: ['Vanuatu'] })).toEqual({ inLanguage: ['bis'] });
  });

  it('round-trips Filters through search params', () => {
    const filters = { inLanguage: ['bis', 'tpi'], hasAudio: ['false'] };

    expect(declaredFilters(facets, declaredFilters(facets, filters))).toEqual(filters);
  });

  it('keeps four-digit years for a date Facet and drops any other value', () => {
    const withDate = declaredFacets(capabilities({ originatedOn: {} }, { originatedOn: { type: 'date' } }));

    expect(declaredFilters(withDate, { originatedOn: ['1965', '0850', '65', '1965-01-01', 'abcd', 1972, '19650'] })).toEqual({
      originatedOn: ['1965', '0850', '1972'],
    });
    expect(declaredFilters(withDate, { originatedOn: 'nineteen' })).toEqual({});
  });
});

describe('toggleValue', () => {
  it('adds an unselected value and removes a selected one', () => {
    expect(toggleValue(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleValue(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('facetValueDisplay', () => {
  it('shows the label, or the name when there is no label', () => {
    const values = facetValueDisplay(
      [
        { name: 'iso639-3:bis', count: 4, label: 'Bislama (bis) · ISO 639-3' },
        { name: 'English', count: 2 },
      ],
      [],
    );

    expect(values.map(({ name, count, text }) => ({ name, count, text }))).toEqual([
      { name: 'iso639-3:bis', count: 4, text: 'Bislama (bis) · ISO 639-3' },
      { name: 'English', count: 2, text: 'English' },
    ]);
  });

  it('gives each value its shown text in lower case for text filtering', () => {
    expect(facetValueDisplay([{ name: 'bis', count: 1, label: 'Bislama' }], [])[0]?.searchText).toBe('bislama');
  });

  it('orders values alphabetically by shown text, ignoring case', () => {
    const values = facetValueDisplay(
      [
        { name: 'a', count: 1, label: 'zebra' },
        { name: 'z', count: 1, label: 'Apple' },
        { name: 'mango', count: 1 },
      ],
      [],
    );

    expect(values.map((value) => value.text)).toEqual(['Apple', 'mango', 'zebra']);
  });

  it('orders numbers within shown text numerically', () => {
    const values = facetValueDisplay(
      [
        { name: 'NT1-010', count: 1 },
        { name: 'NT1-2', count: 1 },
        { name: 'NT1-100', count: 1 },
      ],
      [],
    );

    expect(values.map((value) => value.text)).toEqual(['NT1-2', 'NT1-010', 'NT1-100']);
  });

  it('lists selected values first, each group alphabetical', () => {
    const values = facetValueDisplay(
      [
        { name: 'a', count: 1, label: 'Apple' },
        { name: 'b', count: 1, label: 'Banana' },
        { name: 'c', count: 1, label: 'Cherry' },
        { name: 'd', count: 1, label: 'Date' },
      ],
      ['d', 'b'],
    );

    expect(values.map((value) => value.name)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('shows a selected value missing from the response by a label seen earlier, still at count 0', () => {
    const known = [{ name: 'https://example.org/AA1', count: 7, label: 'AA1 - Songs' }];
    const values = facetValueDisplay([{ name: 'a', count: 3, label: 'Apple' }], ['https://example.org/AA1'], known);

    expect(values.map(({ name, count, text }) => ({ name, count, text }))).toEqual([
      { name: 'https://example.org/AA1', count: 0, text: 'AA1 - Songs' },
      { name: 'a', count: 3, text: 'Apple' },
    ]);
  });

  it('keeps a selected value missing from the response with count 0, shown by its name', () => {
    const values = facetValueDisplay([{ name: 'a', count: 3, label: 'Apple' }], ['https://example.org/AA1']);

    expect(values.map(({ name, count, text }) => ({ name, count, text }))).toEqual([
      { name: 'https://example.org/AA1', count: 0, text: 'https://example.org/AA1' },
      { name: 'a', count: 3, text: 'Apple' },
    ]);
  });

  it('identifies values by name even when labels repeat', () => {
    const values = facetValueDisplay(
      [
        { name: 'x1', count: 1, label: 'Same' },
        { name: 'x2', count: 1, label: 'Same' },
      ],
      ['x2'],
    );

    expect(values.map((value) => value.name)).toEqual(['x2', 'x1']);
  });
});

describe('rememberFacetValues', () => {
  it('remembers values from each response, keeping earlier ones and taking newer labels', () => {
    const first = rememberFacetValues({}, { inLanguage: [{ name: 'bis', count: 4, label: 'Bislama' }] });
    const second = rememberFacetValues(first, {
      inLanguage: [
        { name: 'eng', count: 2, label: 'English' },
        { name: 'bis', count: 1, label: 'Bislama (bis)' },
      ],
      countries: [{ name: 'VU', count: 3, label: 'Vanuatu' }],
    });

    const { inLanguage, countries } = second;

    expect(facetValueText(inLanguage, 'bis')).toBe('Bislama (bis)');
    expect(facetValueText(inLanguage, 'eng')).toBe('English');
    expect(facetValueText(countries, 'VU')).toBe('Vanuatu');
  });

  it('labels a selected value a later response leaves out', () => {
    const known = rememberFacetValues(rememberFacetValues({}, { inLanguage: [{ name: 'bis', count: 4, label: 'Bislama' }] }), {
      inLanguage: [{ name: 'eng', count: 2, label: 'English' }],
    });

    const { inLanguage } = known;

    expect(facetValueText(inLanguage, 'bis')).toBe('Bislama');
    expect(facetValueDisplay([{ name: 'eng', count: 2, label: 'English' }], ['bis'], inLanguage)[0]).toMatchObject({
      name: 'bis',
      count: 0,
      text: 'Bislama',
    });
  });

  it('returns the same record when nothing new was seen', () => {
    const known = rememberFacetValues({}, { inLanguage: [{ name: 'bis', count: 4, label: 'Bislama' }] });

    expect(rememberFacetValues(known, { inLanguage: [{ name: 'bis', count: 9, label: 'Bislama' }] })).toBe(known);
    expect(rememberFacetValues(known, undefined)).toBe(known);
  });
});

describe('facetValueText', () => {
  it('uses the matching value label', () => {
    expect(facetValueText([{ name: 'iso639-3:bis', count: 1, label: 'Bislama' }], 'iso639-3:bis')).toBe('Bislama');
  });

  it('falls back to the name when the value is unlabelled or absent', () => {
    expect(facetValueText([{ name: 'English', count: 1 }], 'English')).toBe('English');
    expect(facetValueText(undefined, 'iso639-3:bis')).toBe('iso639-3:bis');
  });
});

describe('declaredSorts', () => {
  it('offers Relevance first, then the declared Sorts with their labels or keys', () => {
    const caps: Capabilities = {
      search: { sorts: { id: { label: 'Identifier' }, name: { label: 'Name' }, datePublished: {} }, facets: {}, filters: {} },
    };

    expect(declaredSorts(caps)).toEqual([
      { value: 'relevance', label: 'Relevance' },
      { value: 'id', label: 'Identifier' },
      { value: 'name', label: 'Name' },
      { value: 'datePublished', label: 'datePublished' },
    ]);
  });

  it('offers only Relevance when the archive declares no Sorts for search', () => {
    expect(declaredSorts(capabilities({}, {}))).toEqual([{ value: 'relevance', label: 'Relevance' }]);
  });
});

describe('Sort in URL search params', () => {
  const caps: Capabilities = { search: { sorts: { name: { label: 'Name' }, originatedOn: {} }, facets: {}, filters: {} } };

  it('reads a declared Sort and its order', () => {
    expect(sortFromSearchParams(caps, { sort: 'originatedOn', order: 'desc' })).toEqual({ sort: 'originatedOn', order: 'desc' });
  });

  it('defaults to Relevance, ascending', () => {
    expect(sortFromSearchParams(caps, {})).toEqual({ sort: 'relevance', order: 'asc' });
  });

  it('falls back to Relevance for an undeclared Sort', () => {
    expect(sortFromSearchParams(caps, { sort: 'id', order: 'desc' })).toEqual({ sort: 'relevance', order: 'desc' });
  });

  it.each(['up', 7, ['desc']])('falls back to ascending for order %j', (order) => {
    expect(sortFromSearchParams(caps, { sort: 'name', order })).toEqual({ sort: 'name', order: 'asc' });
  });
});

describe('sortRequest', () => {
  it('sends a declared Sort and its order as-is', () => {
    expect(sortRequest({ sort: 'name', order: 'desc' })).toEqual({ sort: 'name', order: 'desc' });
  });

  it('sends neither sort nor order for Relevance', () => {
    expect(sortRequest({ sort: 'relevance', order: 'desc' })).toEqual({});
  });
});

describe('sortSearchParams', () => {
  const caps: Capabilities = { search: { sorts: { name: {}, originatedOn: {} }, facets: {}, filters: {} } };

  it('round-trips a Sort through search params', () => {
    const state = { sort: 'name', order: 'desc' } as const;

    expect(sortFromSearchParams(caps, sortSearchParams(state))).toEqual(state);
  });

  it('leaves the defaults out: Relevance and ascending', () => {
    expect(sortSearchParams({ sort: 'relevance', order: 'asc' })).toEqual({});
    expect(sortSearchParams({ sort: 'name', order: 'asc' })).toEqual({ sort: 'name' });
  });

  it('keeps the direction through Relevance', () => {
    const relevance = sortFromSearchParams(caps, sortSearchParams({ sort: 'relevance', order: 'desc' }));

    expect(relevance).toEqual({ sort: 'relevance', order: 'desc' });
    expect(sortFromSearchParams(caps, sortSearchParams({ ...relevance, sort: 'originatedOn' }))).toEqual({ sort: 'originatedOn', order: 'desc' });
  });
});

describe('groupByDecade', () => {
  const values = [
    { name: '1965', count: 9 },
    { name: '1968', count: 1 },
    { name: '1972', count: 6 },
  ];

  it('groups years into decades, newest first, with summed counts and years oldest first', () => {
    expect(groupByDecade(values, [])).toEqual([
      { name: '1970s', count: 6, selection: 'none', years: [{ name: '1972', count: 6 }] },
      {
        name: '1960s',
        count: 10,
        selection: 'none',
        years: [
          { name: '1965', count: 9 },
          { name: '1968', count: 1 },
        ],
      },
    ]);
  });

  it('reads the year from a zero-padded name', () => {
    expect(
      groupByDecade(
        [
          { name: '0850', count: 2 },
          { name: '1901', count: 1 },
        ],
        [],
      ).map(({ name }) => name),
    ).toEqual(['1900s', '850s']);
  });

  it('orders decades and years numerically even when the response is unordered', () => {
    const decades = groupByDecade(
      [
        { name: '1968', count: 1 },
        { name: '0850', count: 1 },
        { name: '1965', count: 1 },
        { name: '2001', count: 1 },
      ],
      [],
    );

    expect(decades.map(({ name, years }) => [name, years.map((year) => year.name)])).toEqual([
      ['2000s', ['2001']],
      ['1960s', ['1965', '1968']],
      ['850s', ['0850']],
    ]);
  });

  it('marks a decade all, some or none selected', () => {
    expect(groupByDecade(values, ['1965', '1968', '1972']).map(({ selection }) => selection)).toEqual(['all', 'all']);
    expect(groupByDecade(values, ['1968']).map(({ selection }) => selection)).toEqual(['none', 'some']);
  });

  it('keeps a selected year missing from the response with count 0', () => {
    expect(groupByDecade([{ name: '1972', count: 6 }], ['1965'])).toEqual([
      { name: '1970s', count: 6, selection: 'none', years: [{ name: '1972', count: 6 }] },
      { name: '1960s', count: 0, selection: 'all', years: [{ name: '1965', count: 0 }] },
    ]);
  });

  it('skips values whose name is not a year', () => {
    expect(groupByDecade([{ name: 'unknown', count: 3 }], [])).toEqual([]);
  });
});

describe('request Filters', () => {
  it('turns a year into a whole-year range', () => {
    expect(yearToRange('1965')).toEqual({ gte: '1965-01-01', lte: '1965-12-31' });
    expect(yearToRange('0850')).toEqual({ gte: '0850-01-01', lte: '0850-12-31' });
  });

  it('sends a date Filter as year ranges and other Filters as their values', () => {
    const facets = [
      { key: 'inLanguage', label: 'Language', type: 'string' as const },
      { key: 'originatedOn', label: 'Date originated', type: 'date' as const },
    ];

    expect(toRequestFilters(facets, { inLanguage: ['bis'], originatedOn: ['1965', '1972'] })).toEqual({
      inLanguage: ['bis'],
      originatedOn: [
        { gte: '1965-01-01', lte: '1965-12-31' },
        { gte: '1972-01-01', lte: '1972-12-31' },
      ],
    });
  });
});

describe('toggleDecade', () => {
  const decade = groupByDecade(
    [
      { name: '1965', count: 1 },
      { name: '1968', count: 1 },
    ],
    [],
  )[0] as Decade;

  it('selects every year of a decade not wholly selected, keeping other selections', () => {
    expect(toggleDecade(['1972', '1968'], decade)).toEqual(['1972', '1968', '1965']);
  });

  it('clears every year of a wholly selected decade', () => {
    expect(toggleDecade(['1972', '1965', '1968'], decade)).toEqual(['1972']);
  });

  it('decides from the selection it is given, not the decade it was drawn with', () => {
    expect(toggleDecade(['1965'], { ...decade, selection: 'all' })).toEqual(['1965', '1968']);
    expect(toggleDecade(['1965', '1968'], { ...decade, selection: 'none' })).toEqual([]);
  });
});

describe('showMoreButton', () => {
  const state = { loaded: 12, initialVisible: 5, isShowingAll: false, canLoadMore: true };

  it('reveals hidden loaded values first', () => {
    expect(showMoreButton(state)).toEqual({ action: 'reveal', hidden: 7 });
  });

  it('loads from the archive once every loaded value is showing', () => {
    expect(showMoreButton({ ...state, isShowingAll: true })).toEqual({ action: 'load' });
    expect(showMoreButton({ ...state, loaded: 3 })).toEqual({ action: 'load' });
  });

  it('offers to show fewer when everything is loaded and showing', () => {
    expect(showMoreButton({ ...state, isShowingAll: true, canLoadMore: false })).toEqual({ action: 'fewer' });
  });

  it('offers nothing when every value fits and none can be loaded', () => {
    expect(showMoreButton({ ...state, loaded: 5, canLoadMore: false })).toBeUndefined();
  });
});

describe('showMoreRequest', () => {
  const facets = declaredFacets({
    search: {
      sorts: {},
      facets: { inLanguage: { label: 'Language' }, hasAudio: {}, originatedOn: {} },
      filters: { inLanguage: { type: 'string' }, hasAudio: { type: 'boolean' }, originatedOn: { type: 'date' } },
      facetSize: { default: 10, max: 10000 },
    },
  });
  const facet = (key: string) => facets.find((declared) => declared.key === key) as DeclaredFacet;
  const request = { query: 'song', filters: { hasAudio: ['true'] } };

  it('repeats the search with no results and the maximum size for just that facet', () => {
    expect(showMoreRequest(facet('inLanguage'), ['inLanguage', 'hasAudio'], request)).toEqual({
      query: 'song',
      filters: { hasAudio: ['true'] },
      limit: 0,
      facetSize: { inLanguage: 10000 },
    });
  });

  it('builds nothing for a facet the archive did not cut short', () => {
    expect(showMoreRequest(facet('inLanguage'), ['hasAudio'], request)).toBeUndefined();
    expect(showMoreRequest(facet('inLanguage'), undefined, request)).toBeUndefined();
  });

  it('builds nothing when the archive declares no facet size', () => {
    expect(showMoreRequest({ key: 'inLanguage', label: 'Language', type: 'string' }, ['inLanguage'], request)).toBeUndefined();
  });

  it('builds nothing for boolean and date facets', () => {
    expect(showMoreRequest(facet('hasAudio'), ['hasAudio'], request)).toBeUndefined();
    expect(showMoreRequest(facet('originatedOn'), ['originatedOn'], request)).toBeUndefined();
  });
});
