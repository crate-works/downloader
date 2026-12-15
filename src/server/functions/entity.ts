import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getCookie } from '#/server/services/cookies.ts';
import * as rocrate from '#/server/services/rocrate.ts';
import { isCollection, isObject } from '#/shared/types/entity.ts';
import type { Entity } from '#/shared/types/index.ts';

const entitySchema = z.object({
  id: z.string().min(1),
});

export const getEntity = createServerFn({ method: 'GET' })
  .validator(entitySchema)
  .handler(async ({ data }): Promise<Entity> => {
    const token = getCookie('access_token');

    return rocrate.getEntity(data.id, token);
  });

// A missing or forbidden entity reads the same, so the answer doesn't reveal what exists.
export const findLinkedEntity = createServerFn({ method: 'GET' })
  .validator(entitySchema)
  .handler(async ({ data }): Promise<Entity | null> => {
    try {
      const entity = await rocrate.getEntity(data.id, getCookie('access_token'));

      return isCollection(entity) || isObject(entity) ? entity : null;
    } catch (error) {
      if (error instanceof rocrate.RoCrateApiError && (error.status === 404 || error.status === 403)) {
        return null;
      }

      throw error;
    }
  });
