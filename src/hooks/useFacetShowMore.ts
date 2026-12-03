import { useQuery } from '@tanstack/react-query';
import { searchEntities } from '#/server/functions/search.ts';

export type SearchInput = Parameters<typeof searchEntities>[0]['data'];

export const useFacetShowMore = (request: SearchInput | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ['search', 'showMore', request],
    queryFn: () => searchEntities({ data: request as SearchInput }),
    staleTime: 2 * 60 * 1000,
    enabled: enabled && request !== undefined,
  });
