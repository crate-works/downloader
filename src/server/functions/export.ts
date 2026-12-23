import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { startExport } from '#/server/services/exports.ts';
import type { JobStatus } from '#/shared/types/index.ts';
import { cancelJob, getJobStatus as getJobStatusFromStore } from '#/worker/jobStore.ts';

const exportFileSchema = z.object({
  id: z.string(),
  filename: z.string(),
  size: z.number(),
  memberOf: z.object({
    id: z.string(),
    name: z.string(),
  }),
});

const exportItemSchema = z.object({
  id: z.string(),
});

const exportRequestSchema = z
  .object({
    files: z.array(exportFileSchema).default([]),
    items: z.array(exportItemSchema).default([]),
    email: z.email('Valid email required').optional(),
  })
  .refine((data) => data.files.length + data.items.length >= 1, {
    message: 'At least one file or item must be selected',
  });

export const submitExport = createServerFn({ method: 'POST' })
  .validator((data: unknown) => exportRequestSchema.parse(data))
  .handler(({ data }) => startExport(data));

export const getJobStatus = createServerFn({ method: 'GET' })
  .validator((data: unknown) => z.object({ jobId: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<JobStatus | null> => {
    return getJobStatusFromStore(data.jobId);
  });

// Cooperatively cancel a running export. Authorised by knowledge of the job UUID
// alone (consistent with getJobStatus), but note this is a destructive capability.
export const cancelExport = createServerFn({ method: 'POST' })
  .validator((data: unknown) => z.object({ jobId: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<{ success: boolean }> => {
    return { success: cancelJob(data.jobId) };
  });
