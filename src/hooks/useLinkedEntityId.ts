import { useSearch } from '@tanstack/react-router';

export const useLinkedEntityId = (): string | undefined => {
  const { id } = useSearch({ strict: false });

  return typeof id === 'string' ? id : undefined;
};
