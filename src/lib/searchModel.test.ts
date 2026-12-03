import { describe, expect, it } from 'vitest';
import type { Capabilities } from '#/shared/types/index.ts';
import {
  declaredFacets,
  declaredSorts,
  facetValueDisplay,
  facetValueText,
  filtersFromSearchParams,
  filtersToSearchParams,
  sortFromSearchParams,
  sortParams,
} from './searchModel.ts';

const capabilities = (facets: Capabilities['search']['facets'], filters: Capabilities['search']['filters']): Capabilities => ({
  sorts: {},
  search: { facets, filters },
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

  it.each(['q', 'page', 'pageSize', 'sort', 'order'])('leaves out a facet whose key clashes with the %s route param', (key) => {
    const caps = capabilities({ [key]: {}, inLanguage: {} }, { [key]: { type: 'string' }, inLanguage: { type: 'string' } });

    expect(declaredFacets(caps).map((facet) => facet.key)).toEqual(['inLanguage']);
  });
});

describe('URL search params and Filters', () => {
  const caps = capabilities(
    { inLanguage: { label: 'Language' }, hasAudio: {}, license: {} },
    { inLanguage: { type: 'string' }, hasAudio: { type: 'boolean' }, license: { type: 'string' } },
  );

  it('reads Filters for declared facets', () => {
    expect(filtersFromSearchParams(caps, { q: 'bislama', page: 2, inLanguage: ['bis', 'tpi'], hasAudio: ['true'] })).toEqual({
      inLanguage: ['bis', 'tpi'],
      hasAudio: ['true'],
    });
  });

  it('drops undeclared Filter keys', () => {
    expect(filtersFromSearchParams(caps, { countries: ['Vanuatu'], inLanguage: ['bis'] })).toEqual({ inLanguage: ['bis'] });
  });

  it('accepts a single hand-edited value as a one-value Filter', () => {
    expect(filtersFromSearchParams(caps, { license: 'cc-by', hasAudio: true })).toEqual({ license: ['cc-by'], hasAudio: ['true'] });
  });

  it('ignores empty and malformed values', () => {
    expect(filtersFromSearchParams(caps, { inLanguage: [], license: { nested: 1 }, hasAudio: null })).toEqual({});
  });

  it('writes only declared, non-empty Filters back to search params', () => {
    expect(filtersToSearchParams(caps, { inLanguage: ['bis'], license: [], countries: ['Vanuatu'] })).toEqual({ inLanguage: ['bis'] });
  });

  it('round-trips Filters through search params', () => {
    const filters = { inLanguage: ['bis', 'tpi'], hasAudio: ['false'] };

    expect(filtersFromSearchParams(caps, filtersToSearchParams(caps, filters))).toEqual(filters);
  });

  it('leaves date Filters out until date Facets are supported', () => {
    const withDate = capabilities({ originatedOn: {} }, { originatedOn: { type: 'date' } });

    expect(filtersFromSearchParams(withDate, { originatedOn: ['1965'] })).toEqual({});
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

    expect(values).toEqual([
      { name: 'iso639-3:bis', count: 4, text: 'Bislama (bis) · ISO 639-3' },
      { name: 'English', count: 2, text: 'English' },
    ]);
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

  it('keeps a selected value missing from the response with count 0, shown by its name', () => {
    const values = facetValueDisplay([{ name: 'a', count: 3, label: 'Apple' }], ['https://example.org/AA1']);

    expect(values).toEqual([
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
      sorts: { id: { label: 'Identifier' }, name: { label: 'Name' }, datePublished: {} },
      search: { facets: {}, filters: {} },
    };

    expect(declaredSorts(caps)).toEqual([
      { value: 'relevance', label: 'Relevance' },
      { value: 'id', label: 'Identifier' },
      { value: 'name', label: 'Name' },
      { value: 'datePublished', label: 'datePublished' },
    ]);
  });
});

describe('Sort in URL search params', () => {
  const caps: Capabilities = { sorts: { name: { label: 'Name' }, originatedOn: {} }, search: { facets: {}, filters: {} } };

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

describe('sortParams', () => {
  const caps: Capabilities = { sorts: { name: { label: 'Name' } }, search: { facets: {}, filters: {} } };

  it('sends a declared Sort and its order as-is', () => {
    expect(sortParams({ sort: 'name', order: 'desc' })).toEqual({ sort: 'name', order: 'desc' });
  });

  it('sends neither sort nor order for Relevance', () => {
    expect(sortParams({ sort: 'relevance', order: 'desc' })).toEqual({});
  });

  it('round-trips a Sort through search params', () => {
    const state = { sort: 'name', order: 'desc' } as const;

    expect(sortFromSearchParams(caps, sortParams(state))).toEqual(state);
  });
});
