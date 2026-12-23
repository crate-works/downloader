import pLimit from 'p-limit';
import { useCallback, useEffect, useRef } from 'react';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { useContentsLoader } from './useContentsLoader.ts';

const RETRIES = 3;

const limit = pLimit(5);

const useLoadPending = (pending: Set<string>, load: (id: string, retry: number) => Promise<unknown>) => {
  const { failedLoads, setFailedLoads } = useSelectionStore();
  const requested = useRef(new Set<string>());

  const request = useCallback(
    (id: string) => {
      requested.current.add(id);
      limit(async () => {
        if (requested.current.has(id)) {
          await load(id, RETRIES);
        }
      }).catch(() => {
        if (requested.current.has(id)) {
          setFailedLoads((previous) => new Set(previous).add(id));
        }
      });
    },
    [load, setFailedLoads],
  );

  useEffect(() => {
    for (const id of requested.current) {
      if (!pending.has(id)) {
        requested.current.delete(id);
      }
    }

    for (const id of pending) {
      if (!requested.current.has(id)) {
        request(id);
      }
    }
  }, [pending, request]);

  return () => [...pending].filter((id) => failedLoads.has(id)).forEach(request);
};

export const usePendingLoader = () => {
  const { pendingMembers, pendingFiles, failedLoads, setFailedLoads } = useSelectionStore();
  const { loadMembers, loadFiles } = useContentsLoader();
  const retryMembers = useLoadPending(pendingMembers, loadMembers);
  const retryFiles = useLoadPending(pendingFiles, loadFiles);

  useEffect(() => {
    setFailedLoads((previous) => {
      const current = [...previous].filter((id) => pendingMembers.has(id) || pendingFiles.has(id));

      return current.length === previous.size ? previous : new Set(current);
    });
  }, [pendingMembers, pendingFiles, setFailedLoads]);

  return {
    failedIds: [...failedLoads],
    isLoading: [...pendingMembers, ...pendingFiles].some((id) => !failedLoads.has(id)),
    retry: () => {
      setFailedLoads(new Set());
      retryMembers();
      retryFiles();
    },
  };
};
