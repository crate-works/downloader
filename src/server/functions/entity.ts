import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import * as rocrate from '#/server/services/rocrate.ts';
import { asVisitor } from '#/server/services/visitor.ts';
import { isCollection, isObject } from '#/shared/types/entity.ts';
import type { Entity } from '#/shared/types/index.ts';

const entitySchema = z.object({
  id: z.string().min(1),
});

export const getEntity = createServerFn({ method: 'GET' })
  .validator(entitySchema)
  .handler(async ({ data }): Promise<Entity> => {
    return asVisitor((token) => rocrate.getEntity(data.id, token));
  });

// A missing or forbidden entity reads the same, so the answer doesn't reveal what exists.
export const findLinkedEntity = createServerFn({ method: 'GET' })
  .validator(entitySchema)
  .handler(async ({ data }): Promise<Entity | null> => {
    try {
      const entity = await asVisitor((token) => rocrate.getEntity(data.id, token));

      return isCollection(entity) || isObject(entity) ? entity : null;
    } catch (error) {
      if (error instanceof rocrate.RoCrateApiError && (error.status === 404 || error.status === 403)) {
        return null;
      }

      throw error;
    }
  });
