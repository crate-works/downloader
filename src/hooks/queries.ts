import { queryOptions, skipToken } from '@tanstack/react-query';
import { orLogin } from '#/lib/login.ts';
import { getAuthStatus } from '#/server/functions/auth.ts';
import { getCollectionMembers } from '#/server/functions/collections.ts';
import { findLinkedEntity } from '#/server/functions/entity.ts';
import { getFiles } from '#/server/functions/files.ts';
import { searchEntities } from '#/server/functions/search.ts';

// Shared query descriptors so the lazy hooks (useCollectionMembers/useFiles) and the eager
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

export const membersQueryOptions = (collectionId: string) => ({
  queryKey: ['members', collectionId] as const,
  queryFn: () => orLogin(getCollectionMembers({ data: { collectionId } })),
  staleTime: STALE_TIME,
});

export const filesQueryOptions = (parentId: string) => ({
  queryKey: ['files', parentId] as const,
  queryFn: () => orLogin(getFiles({ data: { parentId } })),
  staleTime: STALE_TIME,
});

export type SearchInput = Parameters<typeof searchEntities>[0]['data'];

export const searchQueryOptions = (input: SearchInput | undefined) =>
  queryOptions({
    queryKey: ['search', input],
    queryFn: input ? () => orLogin(searchEntities({ data: input })) : skipToken,
    staleTime: STALE_TIME,
  });

export const linkedEntityQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['linkedEntity', id],
    queryFn: () => orLogin(findLinkedEntity({ data: { id } })),
    staleTime: STALE_TIME,
  });
