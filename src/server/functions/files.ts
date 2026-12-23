import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getCookie } from '#/server/services/cookies.ts';
import * as rocrate from '#/server/services/rocrate.ts';
import type { RoCrateFile } from '#/shared/types/index.ts';

const filesSchema = z.object({
  parentId: z.string().min(1),
});

export const getFiles = createServerFn({ method: 'GET' })
  .validator(filesSchema)
  .handler(async ({ data }): Promise<RoCrateFile[]> => {
    const token = getCookie('access_token');

    return rocrate.getFiles(data.parentId, token);
  });
