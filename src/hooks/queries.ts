import { queryOptions, skipToken } from '@tanstack/react-query';
import { getAuthStatus } from '#/server/functions/auth.ts';
import { getItemsInCollection } from '#/server/functions/collections.ts';
import { findLinkedEntity } from '#/server/functions/entity.ts';
import { getFilesInItem } from '#/server/functions/items.ts';
import { searchEntities } from '#/server/functions/search.ts';

// Shared query descriptors so the lazy hooks (useItems/useFiles) and the eager
// prefetch (usePagePrefetch) read and write the *same* React Query cache entries.
// Keeping the keys and staleTime in one place is what lets a prefetched page
// satisfy the later lazy reads without a refetch.
const STALE_TIME = 5 * 60 * 1000;

const AUTH_CHECK_INTERVAL = 60 * 1000;

export const authStatusQueryOptions = queryOptions({
  queryKey: ['auth', 'status'],
  queryFn: () => getAuthStatus(),
  retry: false,
  staleTime: AUTH_CHECK_INTERVAL,
  refetchInterval: AUTH_CHECK_INTERVAL,
});

export const itemsQueryOptions = (collectionId: string) => ({
  queryKey: ['items', collectionId] as const,
  queryFn: () => getItemsInCollection({ data: { collectionId } }),
  staleTime: STALE_TIME,
});

export const filesQueryOptions = (itemId: string) => ({
  queryKey: ['files', itemId] as const,
  queryFn: () => getFilesInItem({ data: { itemId } }),
  staleTime: STALE_TIME,
});

export type SearchInput = Parameters<typeof searchEntities>[0]['data'];

export const searchQueryOptions = (input: SearchInput | undefined) =>
  queryOptions({
    queryKey: ['search', input],
    queryFn: input ? () => searchEntities({ data: input }) : skipToken,
    staleTime: STALE_TIME,
  });

export const linkedEntityQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['linkedEntity', id],
    queryFn: () => findLinkedEntity({ data: { id } }),
    staleTime: STALE_TIME,
  });
