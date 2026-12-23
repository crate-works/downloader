import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import * as rocrate from '#/server/services/rocrate.ts';
import { asVisitor } from '#/server/services/visitor.ts';
import type { RoCrateFile } from '#/shared/types/index.ts';

const filesSchema = z.object({
  parentId: z.string().min(1),
});

export const getFiles = createServerFn({ method: 'GET' })
  .validator(filesSchema)
  .handler(async ({ data }): Promise<RoCrateFile[]> => {
    return asVisitor((token) => rocrate.getFiles(data.parentId, token));
  });
