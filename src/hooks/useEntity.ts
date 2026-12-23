import { useQuery } from '@tanstack/react-query';
import { orLogin } from '#/lib/login.ts';
import { getEntity } from '#/server/functions/entity.ts';

export const useEntity = (entityId: string | undefined) => {
  return useQuery({
    queryKey: ['entity', entityId],
    queryFn: () => orLogin(getEntity({ data: { id: entityId as string } })),
    staleTime: 5 * 60 * 1000,
    enabled: !!entityId,
  });
};
