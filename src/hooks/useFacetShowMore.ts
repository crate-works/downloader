import { useQuery } from '@tanstack/react-query';
import { type SearchInput, searchQueryOptions } from '#/hooks/queries.ts';

export const useFacetShowMore = (request: SearchInput | undefined, facetKey: string, enabled: boolean) =>
  useQuery({
    ...searchQueryOptions(request),
    select: (response) => response.facets?.[facetKey] ?? [],
    enabled,
  });
