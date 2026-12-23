import { posix } from 'node:path';
import * as Sentry from '@sentry/tanstackstart-react';
import { RoCrateApiError } from '#/server/services/rocrate.ts';
import { formatFileSize } from '#/shared/formatters.ts';
import type { Entity, ExportFileInfo, ExportItemInfo, ExportJobMessage } from '#/shared/types/index.ts';
import {
  completeJob,
  failJob,
  registerJobAbort,
  updateJobDownloadProgress,
  updateJobGroupProgress,
  updateJobPhase,
  updateJobStreamedBytes,
  updateJobTotalSize,
} from './jobStore.ts';
import { sendDownloadEmail } from './services/email.ts';
import { fetchFileStream, fetchRoCrateMetadata, getEntity } from './services/rocrate.ts';
import { deleteFromS3, generatePresignedUrl, uploadStreamToS3 } from './services/s3.ts';
import { createStreamingZip } from './services/zipper.ts';

type FilesByParent = Map<string, ExportFileInfo[]>;

// Extract a clean directory path from an entity ID (URL)
// e.g. "https://admin-catalog.nabu-stage.paradisec.org.au/repository/JFTEST/001"
// becomes "admin-catalog.nabu-stage.paradisec.org.au/JFTEST/001"
const extractPathFromId = (entityId: string): string => {
  try {
    const url = new URL(entityId);
    // Remove /repository/ prefix from path if present
    const cleanPath = url.pathname.replace(/^\/repository\//, '/');

    return `${url.hostname}${cleanPath}`;
  } catch {
    // If not a valid URL, return as-is but sanitise for filesystem
    return entityId.replace(/[<>:"|?*]/g, '_');
  }
};

// e.g. a second "notes.txt" becomes "notes (2).txt"
const createPathAllocator = () => {
  const used = new Set<string>();
  const nextCopy = new Map<string, number>();

  return (path: string): string => {
    const { dir, name, ext } = posix.parse(path);
    let copy = nextCopy.get(path) ?? 2;
    let unique = path;

    while (used.has(unique)) {
      unique = posix.join(dir, `${name} (${copy++})${ext}`);
    }
    nextCopy.set(path, copy);
    used.add(unique);

    return unique;
  };
};

// Someone may be allowed to read an item but not a collection above it.
const skipUnreadable = (collectionId: string, accessToken?: string) => (error: unknown) => {
  // With a token, a 401 means the sign-in has ended rather than that this collection is restricted.
  const refusals = accessToken ? [403, 404] : [401, 403, 404];

  if (error instanceof RoCrateApiError && refusals.includes(error.status)) {
    console.warn(`Leaving out unreadable collection: ${collectionId}`);

    return undefined;
  }

  throw error;
};

const groupFilesByParent = async (
  jobId: string,
  items: ExportItemInfo[],
  files: ExportFileInfo[],
  accessToken?: string,
  signal?: AbortSignal,
): Promise<{ filesByParent: FilesByParent; ancestorIds: Set<string>; totalSize: number }> => {
  // Seed with every explicitly selected item so empty items still get a directory
  const filesByParent: FilesByParent = new Map(items.map(({ id }) => [id, []]));
  let totalSize = 0;

  for (const file of files) {
    totalSize += file.size;
    const siblings = filesByParent.get(file.memberOf.id);
    if (siblings) {
      siblings.push(file);
    } else {
      filesByParent.set(file.memberOf.id, [file]);
    }
  }

  // Finding the collections above each item takes a network call per entity.
  // Report progress against the items so the UI can show a bar.
  const ancestorIds = new Set<string>();
  const visited = new Set<string>();
  let grouped = 0;
  updateJobGroupProgress(jobId, grouped, filesByParent.size);

  for (const parentId of filesByParent.keys()) {
    let entityId: string | undefined = parentId;

    while (entityId && !visited.has(entityId)) {
      visited.add(entityId);
      console.log(`Fetching metadata for entity: ${entityId}`);
      const request: Promise<Entity | undefined> = getEntity(entityId, accessToken, signal);
      const entity: Entity | undefined = await (filesByParent.has(entityId) ? request : request.catch(skipUnreadable(entityId, accessToken)));
      entityId = entity?.memberOf?.id;
      if (entityId) {
        ancestorIds.add(entityId);
      }
    }

    updateJobGroupProgress(jobId, ++grouped, filesByParent.size);
  }

  return { filesByParent, ancestorIds, totalSize };
};

export const processJob = async (job: ExportJobMessage): Promise<void> => {
  const { jobId, files, items, email, accessToken } = job;

  console.log(`Processing job ${jobId}: ${files.length} files, ${items.length} items for ${email ?? 'someone signed out'}`);

  // Cooperative cancellation: cancelJob() aborts this controller, which tears
  // down the in-flight S3 upload and RO-Crate fetches.
  const controller = new AbortController();
  const { signal } = controller;
  registerJobAbort(jobId, controller);

  const s3Key = `exports/${jobId}.zip`;

  // Group files by collection/item hierarchy
  console.log('Grouping files by collection and item...');
  updateJobPhase(jobId, 'grouping');
  const { filesByParent, ancestorIds, totalSize } = await groupFilesByParent(jobId, items, files, accessToken, signal);
  updateJobTotalSize(jobId, totalSize);

  // Streaming phase: fetch → zip → S3 in one pipeline
  updateJobPhase(jobId, 'downloading');
  const zip = createStreamingZip();

  const uploadPromise = uploadStreamToS3(zip.outputStream, s3Key, signal);

  // Prevent unhandled errors on yazl's outputStream (the error also propagates via uploadPromise)
  zip.outputStream.on('error', (error) => {
    console.error('Zip output stream error:', error);
  });

  try {
    const allocatePath = createPathAllocator();

    const addMetadata = (entityId: string, metadata: Buffer) => {
      console.log(`Adding RO-Crate metadata for: ${entityId}`);
      zip.addBuffer(metadata, allocatePath(`${extractPathFromId(entityId)}/ro-crate-metadata.json`));
    };

    for (const collectionId of ancestorIds) {
      if (!filesByParent.has(collectionId)) {
        const metadata = await fetchRoCrateMetadata(collectionId, accessToken, signal).catch(skipUnreadable(collectionId, accessToken));
        if (metadata) {
          addMetadata(collectionId, metadata);
        }
      }
    }

    // Register each file lazily — the fetch only happens when yazl is ready to read,
    // preventing idle connections from being closed by the upstream server.
    let downloadedCount = 0;
    let streamedBytes = 0;

    for (const [parentId, parentFiles] of filesByParent) {
      const parentPath = extractPathFromId(parentId);

      addMetadata(parentId, await fetchRoCrateMetadata(parentId, accessToken, signal));

      for (const file of parentFiles) {
        const fileIndex = ++downloadedCount;

        zip.addStreamLazy(
          async () => {
            console.log(`Streaming file ${fileIndex}/${files.length}: ${file.filename}`);
            updateJobDownloadProgress(jobId, fileIndex);

            const fileStream = await fetchFileStream(file.id, accessToken, signal);
            fileStream.on('end', () => {
              streamedBytes += file.size;
              updateJobStreamedBytes(jobId, streamedBytes);
            });

            return fileStream;
          },
          allocatePath(`${parentPath}/${file.filename}`),
          file.size,
        );
      }
    }

    // Finalize zip and wait for S3 upload to complete.
    // Any error (failed fetch, mid-stream socket close, upload failure) rejects uploadPromise.
    // The whole phase is wrapped so a cancellation that surfaces from a metadata fetch
    // (not just from uploadPromise) still hits the cleanup below, and uploadPromise is
    // always awaited rather than left to reject unhandled when abort() tears it down.
    zip.finalize();
    await uploadPromise;
  } catch (error) {
    // A genuine failure (failed fetch, mid-stream socket close, upload error) — but
    // NOT a cancellation, which also rejects here and is handled by the shared
    // cleanup below. cancelJob already set the phase to 'cancelled'.
    if (!signal.aborted) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Export pipeline failed: ${message}`, error);
      Sentry.captureException(error, { tags: { jobId } });
      failJob(jobId, `Export failed: ${message}`);
      if (email) {
        // Swallowed so the export.ts handler doesn't overwrite the job's failure message
        await sendDownloadEmail({
          to: email,
          fileCount: files.length,
          totalSize: formatFileSize(totalSize),
        }).catch((emailError) => {
          console.error('Failed to send export failure email:', emailError);
          Sentry.captureException(emailError, { tags: { jobId } });
        });
      }

      return;
    }
  }

  // Cancellation cleanup, reached whether the abort surfaced as a rejection above or
  // as a resolved upload (a small zip can land in a single PUT before abort() does).
  // Wait for the upload to settle (swallowing its abort rejection) before deleting,
  // so the delete never races a late PUT and the upload never rejects unhandled.
  // Deleting a missing key is a harmless no-op.
  if (signal.aborted) {
    console.log(`Export job ${jobId} cancelled; removing upload`);
    await uploadPromise.catch(() => {});
    await deleteFromS3(s3Key).catch((deleteError) => {
      console.error(`Failed to delete cancelled upload ${s3Key}:`, deleteError);
    });

    return;
  }

  console.log('Generating presigned URL');
  const downloadUrl = await generatePresignedUrl(s3Key);

  if (email) {
    console.log(`Sending email to ${email}`);
    updateJobPhase(jobId, 'emailing');
    await sendDownloadEmail({
      to: email,
      downloadUrl,
      fileCount: files.length,
      totalSize: formatFileSize(totalSize),
    });
  }

  completeJob(jobId, downloadUrl);
  console.log(`Job ${jobId} completed successfully`);
};
