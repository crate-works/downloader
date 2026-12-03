import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { SortOrder } from '#/lib/searchModel.ts';
import { searchEntities } from '#/server/functions/search.ts';
import type { RequestFilters } from '#/shared/types/search.ts';

type UseSearchOptions = {
  query: string;
  filters?: RequestFilters | undefined;
  limit?: number;
  offset?: number;
  sort?: string | undefined;
  order?: SortOrder | undefined;
  enabled?: boolean;
};

export const useSearch = ({ query, filters, limit = 50, offset = 0, sort, order, enabled = true }: UseSearchOptions) => {
  return useQuery({
    queryKey: ['search', query, filters, limit, offset, sort, order],
    queryFn: () => searchEntities({ data: { query, filters, limit, offset, sort, order } }),
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
    enabled,
  });
};
