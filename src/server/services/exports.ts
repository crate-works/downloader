import * as Sentry from '@sentry/tanstackstart-react';
import type { ExportFileInfo, ExportItemInfo } from '#/shared/types/index.ts';
import { failJob, initJob } from '#/worker/jobStore.ts';
import { processJob } from '#/worker/processor.ts';
import { config } from './config.ts';
import { getSession } from './session.ts';

type ExportRequest = { files: ExportFileInfo[]; items: ExportItemInfo[]; email?: string | undefined };

type ExportResponse = { success: true; jobId: string } | { success: false };

export const startExport = async ({ files, items, email: requestedEmail }: ExportRequest): Promise<ExportResponse> => {
  const session = await getSession();

  // Only pages that were signed in send an email address, so without a session the sign-in has ended.
  if (!session && (requestedEmail || config.LOGIN_REQUIRED)) {
    return { success: false };
  }

  // The typed address only counts for accounts without one of their own.
  const email = session?.user.email ?? requestedEmail;
  const jobId = crypto.randomUUID();
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  initJob(jobId, { totalFiles: files.length, totalSize, sendsEmail: !!email });

  // Run in background - don't await
  processJob({ jobId, files, items, email, accessToken: session?.accessToken, requestedAt: new Date().toISOString() }).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Export job ${jobId} failed:`, error);
    Sentry.captureException(error, { tags: { jobId } });
    failJob(jobId, message);
  });

  return { success: true, jobId };
};
