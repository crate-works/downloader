import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useSetAtom } from 'jotai';
import { useHydrateAtoms } from 'jotai/utils';
import { useEffect, useMemo } from 'react';
import { z } from 'zod';
import { LinkedEntityView } from '#/components/browser/LinkedEntityView.tsx';
import { SelectionSummary } from '#/components/browser/SelectionSummary.tsx';
import { SearchResults } from '#/components/search/SearchResults.tsx';
import { useReloadOnSignIn } from '#/hooks/useReloadOnSignIn.ts';
import { checkLogin, isLoginRequired, loginRedirect, resumePage } from '#/lib/login.ts';
import {
  declaredFacets,
  declaredFilters,
  declaredSorts,
  linkedEntityParam,
  type SortState,
  sortFromSearchParams,
  sortSearchParams,
} from '#/lib/searchModel.ts';
import { getBlockedMediaTypes } from '#/server/functions/blockedMediaTypes.ts';
import { getCapabilities } from '#/server/functions/capabilities.ts';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '#/shared/constants.ts';
import type { FacetFilters } from '#/shared/types/search.ts';
import { blockedMediaTypesAtom, restoreSelection } from '#/store/selectionStore.ts';

const browserSearchSchema = z.looseObject({
  q: z.string().min(1).optional(),
  id: linkedEntityParam,
  page: z.number().int().positive().optional().default(1),
  // `.default` keeps the param optional and fills an absent value; `.catch`
  // handles an out-of-range one (e.g. a hand-edited ?pageSize=999) by falling
  // back to the default rather than throwing.
  pageSize: z.literal(PAGE_SIZE_OPTIONS).default(DEFAULT_PAGE_SIZE).catch(DEFAULT_PAGE_SIZE),
});

export const Route = createFileRoute('/browser')({
  validateSearch: browserSearchSchema,
  beforeLoad: checkLogin,
  loader: async ({ location, preload }) => {
    try {
      const [capabilities, blockedMediaTypes] = await Promise.all([getCapabilities(), getBlockedMediaTypes()]);

      return { capabilities, blockedMediaTypes };
    } catch (error) {
      throw isLoginRequired(error) ? loginRedirect({ location, preload }) : error;
    }
  },
  staleTime: 5 * 60 * 1000,
  component: BrowserPage,
});

function BrowserPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { capabilities, blockedMediaTypes } = Route.useLoaderData();
  // Hydrating only applies the first value, so the effect picks up a later change
  useHydrateAtoms([[blockedMediaTypesAtom, blockedMediaTypes]]);
  const setBlockedMediaTypes = useSetAtom(blockedMediaTypesAtom);
  useEffect(() => setBlockedMediaTypes(blockedMediaTypes), [blockedMediaTypes, setBlockedMediaTypes]);
  const isSignedIn = !!user;
  useEffect(() => restoreSelection(isSignedIn), [isSignedIn]);
  useEffect(() => {
    window.addEventListener('pageshow', resumePage);

    return () => window.removeEventListener('pageshow', resumePage);
  }, []);
  useReloadOnSignIn();
  const search = Route.useSearch();
  const { q = '', page, pageSize, id } = search;

  const query = q;

  const facets = useMemo(() => declaredFacets(capabilities), [capabilities]);
  const sorts = useMemo(() => declaredSorts(capabilities), [capabilities]);
  const sort = useMemo(() => sortFromSearchParams(capabilities, search), [capabilities, search]);

  const filters = useMemo(() => {
    const result = declaredFilters(facets, search);

    return Object.keys(result).length > 0 ? result : undefined;
  }, [facets, search]);

  const buildSearchParams = (overrides: {
    page?: number;
    filters?: FacetFilters;
    q?: string;
    pageSize?: number;
    sort?: SortState;
  }): Record<string, string | number | string[] | undefined> => {
    const activeQuery = overrides.q ?? q;
    const activeFilters = overrides.filters ?? filters ?? {};

    return {
      ...declaredFilters(facets, activeFilters),
      q: activeQuery || undefined,
      page: overrides.page ?? page,
      pageSize: overrides.pageSize ?? pageSize,
      ...sortSearchParams(overrides.sort ?? sort),
    };
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: '/browser',
      search: buildSearchParams({ page: newPage }),
    });
  };

  const handleFiltersChange = (newFilters: FacetFilters) => {
    navigate({
      to: '/browser',
      search: buildSearchParams({ page: 1, filters: newFilters }),
    });
  };

  const handleSortChange = (newSort: SortState) => {
    // Reset to page 1: a new ordering makes the current page number meaningless.
    navigate({
      to: '/browser',
      search: buildSearchParams({ page: 1, sort: newSort }),
    });
  };

  const handlePageSizeChange = (newSize: number) => {
    // Reset to page 1: the old page number rarely maps to a valid page under a
    // new size, and the larger size means fewer pages overall.
    navigate({
      to: '/browser',
      search: buildSearchParams({ page: 1, pageSize: newSize }),
    });
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{q ? 'Search Results' : 'Browse Collections'}</h1>
      </div>

      {id ? (
        <LinkedEntityView id={id} onShowAll={() => navigate({ to: '/browser', search: {} })} />
      ) : (
        <SearchResults
          query={query}
          page={page}
          pageSize={pageSize}
          sort={sort}
          sorts={sorts}
          facets={facets}
          filters={filters}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          onSortChange={handleSortChange}
          onFiltersChange={handleFiltersChange}
        />
      )}

      <SelectionSummary user={user} />
    </div>
  );
}
