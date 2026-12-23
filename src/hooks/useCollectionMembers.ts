import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { membersQueryOptions } from './queries.ts';

export const useCollectionMembers = (collectionId: string) => {
  const { registerCollectionMembers } = useSelectionStore();

  const query = useQuery({
    ...membersQueryOptions(collectionId),
    enabled: !!collectionId,
  });

  useEffect(() => {
    if (query.data) {
      registerCollectionMembers(collectionId, query.data);
    }
  }, [query.data, collectionId, registerCollectionMembers]);

  return query;
};
