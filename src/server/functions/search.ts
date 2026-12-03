import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getCookie } from '#/server/services/cookies.ts';
import * as rocrate from '#/server/services/rocrate.ts';
import type { SearchRequest } from '#/shared/types/index.ts';

const searchSchema = z.object({
  query: z.string(),
  filters: z.record(z.string(), z.union([z.array(z.string()), z.array(z.object({ gte: z.string().optional(), lte: z.string().optional() }))])).optional(),
  limit: z.number().int().nonnegative().optional(),
  offset: z.number().int().nonnegative().optional(),
  sort: z.string().min(1).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  facetSize: z.record(z.string(), z.number().int().positive()).optional(),
});

export const searchEntities = createServerFn({ method: 'POST' })
  .validator(searchSchema)
  .handler(async ({ data }) => {
    const token = getCookie('access_token');

    const request: SearchRequest = {
      searchType: 'basic',
      query: data.query,
      limit: data.limit ?? 50,
      offset: data.offset ?? 0,
    };

    if (data.filters && Object.keys(data.filters).length > 0) {
      request.filters = data.filters;
    }

    if (data.sort) {
      request.sort = data.sort;
    }

    if (data.order) {
      request.order = data.order;
    }

    if (data.facetSize) {
      request.facetSize = data.facetSize;
    }

    return rocrate.search(request, token);
  });
