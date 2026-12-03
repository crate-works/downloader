import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getCookie } from '#/server/services/cookies.ts';
import * as rocrate from '#/server/services/rocrate.ts';
import { type DateRange, type SearchRequest, SORT_ORDERS } from '#/shared/types/index.ts';

const dateRangeSchema: z.ZodType<DateRange> = z.object({ gte: z.string().optional(), lte: z.string().optional() });

const searchSchema = z.object({
  query: z.string(),
  filters: z.record(z.string(), z.union([z.array(z.string()), z.array(dateRangeSchema)])).optional(),
  limit: z.number().int().nonnegative().optional(),
  offset: z.number().int().nonnegative().optional(),
  sort: z.string().min(1).optional(),
  order: z.enum(SORT_ORDERS).optional(),
  facetSize: z.record(z.string(), z.number().int().positive()).optional(),
});

export const searchEntities = createServerFn({ method: 'POST' })
  .validator(searchSchema)
  .handler(async ({ data }) => {
    const token = getCookie('access_token');

    const { filters, ...rest } = data;
    const request: SearchRequest = {
      searchType: 'basic',
      ...rest,
      limit: rest.limit ?? 50,
      offset: rest.offset ?? 0,
      ...(filters && Object.keys(filters).length > 0 ? { filters } : {}),
    };

    return rocrate.search(request, token);
  });
