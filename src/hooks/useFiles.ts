import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { filesQueryOptions } from './queries.ts';

export const useFiles = (parentId: string, enabled = true) => {
  const { addFileMetadata, registerFiles } = useSelectionStore();

  const query = useQuery({
    ...filesQueryOptions(parentId),
    enabled: enabled && !!parentId,
  });

  useEffect(() => {
    if (query.data) {
      addFileMetadata(query.data);
      registerFiles(parentId, query.data);
    }
  }, [query.data, parentId, addFileMetadata, registerFiles]);

  return query;
};
