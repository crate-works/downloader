import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { Entity, RoCrateFile } from '#/shared/types/index.ts';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { filesQueryOptions, membersQueryOptions } from './queries.ts';

export const useContentsLoader = () => {
  const queryClient = useQueryClient();
  const { registerCollectionMembers, registerFiles, addFileMetadata } = useSelectionStore();

  const loadMembers = useCallback(
    async (collectionId: string, retry = 0): Promise<Entity[]> => {
      const members = await queryClient.ensureQueryData({ ...membersQueryOptions(collectionId), retry });
      registerCollectionMembers(collectionId, members);

      return members;
    },
    [queryClient, registerCollectionMembers],
  );

  const loadFiles = useCallback(
    async (parentId: string, retry = 0): Promise<RoCrateFile[]> => {
      const files = await queryClient.ensureQueryData({ ...filesQueryOptions(parentId), retry });
      addFileMetadata(files);
      registerFiles(parentId, files);

      return files;
    },
    [queryClient, addFileMetadata, registerFiles],
  );

  return { loadMembers, loadFiles };
};
