import pLimit from 'p-limit';
import { useEffect, useState } from 'react';
import { walkCollections } from '#/lib/walkCollections.ts';
import { isCollection, isEssence, isObject } from '#/shared/types/entity.ts';
import type { Entity, EntityRef } from '#/shared/types/index.ts';
import { useContentsLoader } from './useContentsLoader.ts';

const CONCURRENCY = 5;

// Safety ceiling: "current page" bounds entities (50), but each collection can
// transitively resolve to thousands of items/files. Stop and surface a notice
// rather than firing an unbounded number of requests.
const MAX_ITEMS = 20_000;

type PrefetchPhase = 'idle' | 'items' | 'files' | 'done';

export type PagePrefetchState = {
  phase: PrefetchPhase;
  loadedItems: number;
  totalItems: number;
  fileIds: Set<string>;
  failedCount: number;
  capped: boolean;
};

const INITIAL: PagePrefetchState = {
  phase: 'idle',
  loadedItems: 0,
  totalItems: 0,
  fileIds: new Set(),
  failedCount: 0,
  capped: false,
};

// Minimal shape needed to drive prefetching, satisfied by the search result
// entities (SearchEntity). `memberOf` is the parent ref — for an essence it
// points at the item whose file list we prefetch to resolve it.
type PrefetchEntity = { id: string; entityType: string; memberOf?: EntityRef | undefined };

// Eagerly resolve every item + file for the current page of search results,
// warming the React Query cache (same keys the lazy hooks use) and the
// selection store. Returns the page-scoped set of file IDs so the filter bar
// can derive its mimetypes without reading the global, append-only metadata map.
export const usePagePrefetch = (entities: PrefetchEntity[] | undefined): PagePrefetchState => {
  const { loadMembers, loadFiles } = useContentsLoader();
  const [state, setState] = useState<PagePrefetchState>(INITIAL);

  // Re-run whenever the set of entities on the page changes.
  const signature = entities?.map((entity) => entity.id).join(',') ?? '';

  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the entity-id `signature` so the prefetch re-runs only when the page's entities change, not on every render (entities is a fresh array each render).
  useEffect(() => {
    if (!entities || entities.length === 0) {
      setState(INITIAL);
      return;
    }

    let cancelled = false;
    const limit = pLimit(CONCURRENCY);
    const fileIds = new Set<string>();
    let failedCount = 0;
    let capped = false;

    setState({ ...INITIAL, phase: 'items' });

    const loadOrSkip = (collectionId: string) =>
      limit(async (): Promise<Entity[]> => {
        if (cancelled) {
          return [];
        }

        try {
          return await loadMembers(collectionId);
        } catch {
          failedCount += 1;

          return [];
        }
      });

    // Everything on the page that can hold files, each once: collections at any
    // depth, items, and the parents of any essences.
    const resolveParentIds = async (): Promise<string[]> => {
      const collections = entities.filter(isCollection).map(({ id }) => id);
      const directItems = entities.filter(isObject).map(({ id }) => id);
      const essenceParentIds = entities
        .filter(isEssence)
        .map((essence) => essence.memberOf?.id)
        .filter((id): id is string => !!id);

      const walked = await walkCollections(collections, loadOrSkip, MAX_ITEMS);
      capped = walked.capped;

      return [...new Set([...walked.collectionIds, ...directItems, ...walked.itemIds, ...essenceParentIds])];
    };

    const resolveFiles = async (parentIds: string[]) => {
      let scheduled = parentIds;
      if (scheduled.length > MAX_ITEMS) {
        scheduled = scheduled.slice(0, MAX_ITEMS);
        capped = true;
      }

      if (cancelled) {
        return;
      }

      setState((prev) => ({ ...prev, phase: 'files', totalItems: scheduled.length, capped }));

      await Promise.all(
        scheduled.map((parentId) =>
          limit(async () => {
            if (cancelled) {
              return;
            }

            try {
              const files = await loadFiles(parentId);

              if (cancelled) {
                return;
              }

              for (const file of files) {
                fileIds.add(file.id);
              }
            } catch {
              failedCount += 1;
            } finally {
              if (!cancelled) {
                setState((prev) => ({
                  ...prev,
                  loadedItems: prev.loadedItems + 1,
                  fileIds: new Set(fileIds),
                  failedCount,
                }));
              }
            }
          }),
        ),
      );
    };

    (async () => {
      const parentIds = await resolveParentIds();
      if (cancelled) {
        return;
      }
      await resolveFiles(parentIds);
      if (!cancelled) {
        setState((prev) => ({ ...prev, phase: 'done', fileIds: new Set(fileIds), failedCount, capped }));
      }
    })();

    return () => {
      cancelled = true;
      limit.clearQueue();
    };
  }, [signature, loadMembers, loadFiles]);

  return state;
};
