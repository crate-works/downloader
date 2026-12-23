import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import * as rocrate from '#/server/services/rocrate.ts';
import { asVisitor } from '#/server/services/visitor.ts';
import type { Entity } from '#/shared/types/index.ts';

const collectionMembersSchema = z.object({
  collectionId: z.string().min(1),
});

export const getCollectionMembers = createServerFn({ method: 'GET' })
  .validator(collectionMembersSchema)
  .handler(async ({ data }): Promise<Entity[]> => {
    return asVisitor((token) => rocrate.getCollectionMembers(data.collectionId, token));
  });
