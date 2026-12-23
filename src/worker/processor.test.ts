import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoCrateApiError } from '#/server/services/rocrate.ts';
import { ENTITY_TYPE } from '#/shared/types/entity.ts';
import type { ExportJobMessage } from '#/shared/types/index.ts';
import { getJobStatus, initJob } from './jobStore.ts';
import { processJob } from './processor.ts';
import { sendDownloadEmail } from './services/email.ts';
import { fetchRoCrateMetadata, getEntity } from './services/rocrate.ts';
import { uploadStreamToS3 } from './services/s3.ts';

const zip = vi.hoisted(() => ({ paths: [] as string[] }));

vi.mock('./services/zipper.ts', () => ({
  createStreamingZip: () => ({
    outputStream: { on: () => {} },
    addBuffer: (_data: Buffer, path: string) => zip.paths.push(path),
    addStreamLazy: (_getStream: unknown, path: string) => zip.paths.push(path),
    finalize: () => {},
  }),
}));
vi.mock('./services/s3.ts', () => ({
  uploadStreamToS3: vi.fn(),
  deleteFromS3: async () => {},
  generatePresignedUrl: async () => 'https://example.com/zip',
}));
vi.mock('./services/email.ts', () => ({ sendDownloadEmail: vi.fn(async () => {}) }));
vi.mock('./services/rocrate.ts', () => ({
  fetchFileStream: vi.fn(),
  fetchRoCrateMetadata: vi.fn(),
  getEntity: vi.fn(),
}));

const BASE = 'https://archive.example.com/repository';

const PARENTS: Record<string, string | undefined> = {
  [`${BASE}/ICE/S1A/talk`]: `${BASE}/ICE/S1A`,
  [`${BASE}/ICE/S1A`]: `${BASE}/ICE`,
  [`${BASE}/loop/a`]: `${BASE}/loop/b`,
  [`${BASE}/loop/b`]: `${BASE}/loop/a`,
};

const file = (parent: string, filename: string, id = `${BASE}/${parent}/${filename}`) => ({
  id,
  filename,
  size: 1,
  memberOf: { id: `${BASE}/${parent}`, name: parent },
});

const run = async (files: ExportJobMessage['files'], items: string[] = []) => {
  initJob('job', { totalFiles: files.length, totalSize: files.length, sendsEmail: true });
  await processJob({
    jobId: 'job',
    files,
    items: items.map((id) => ({ id: `${BASE}/${id}` })),
    email: 'someone@example.com',
    accessToken: 'token',
    requestedAt: '',
  });

  expect(getJobStatus('job')?.phase).toBe('complete');

  return zip.paths.map((path) => path.replace('archive.example.com/', '')).sort();
};

describe('processJob', () => {
  beforeEach(() => {
    zip.paths = [];
    vi.mocked(sendDownloadEmail).mockReset().mockResolvedValue(undefined);
    vi.mocked(uploadStreamToS3).mockReset().mockResolvedValue(undefined);
    vi.mocked(fetchRoCrateMetadata).mockImplementation(async () => Buffer.from('{}'));
    vi.mocked(getEntity).mockImplementation(async (id) => {
      const parent = PARENTS[id];

      return { id, name: id, entityType: ENTITY_TYPE.object, memberOf: parent ? { id: parent, name: parent } : undefined };
    });
  });

  it('adds the metadata of every collection above, and files directly in a collection', async () => {
    expect(await run([file('ICE/S1A/talk', 'talk.txt'), file('ICE', 'README.html')], ['ICE/S1A/talk'])).toEqual([
      'ICE/README.html',
      'ICE/S1A/ro-crate-metadata.json',
      'ICE/S1A/talk/ro-crate-metadata.json',
      'ICE/S1A/talk/talk.txt',
      'ICE/ro-crate-metadata.json',
    ]);
  });

  it.each([403, 404])('leaves out a collection above that answers %i', async (status) => {
    const refuse = async (id: string) => {
      if (id === `${BASE}/ICE`) {
        throw new RoCrateApiError(status, 'refused');
      }
    };
    const readEntity = vi.mocked(getEntity).getMockImplementation();
    vi.mocked(getEntity).mockImplementation(async (id, ...rest) => {
      await refuse(id);

      return (await readEntity?.(id, ...rest)) as Awaited<ReturnType<typeof getEntity>>;
    });
    vi.mocked(fetchRoCrateMetadata).mockImplementation(async (id) => {
      await refuse(id);

      return Buffer.from('{}');
    });

    expect(await run([file('ICE/S1A/talk', 'talk.txt')])).toEqual([
      'ICE/S1A/ro-crate-metadata.json',
      'ICE/S1A/talk/ro-crate-metadata.json',
      'ICE/S1A/talk/talk.txt',
    ]);
  });

  it.each([
    { name: 'the selected object is refused', id: `${BASE}/ICE/S1A/talk`, status: 403 },
    { name: 'a collection above has a server error', id: `${BASE}/ICE`, status: 500 },
  ])('fails when $name', async ({ id: failing, status }) => {
    vi.mocked(fetchRoCrateMetadata).mockImplementation(async (id) => {
      if (id === failing) {
        throw new RoCrateApiError(status, 'refused');
      }

      return Buffer.from('{}');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    initJob('job', { totalFiles: 0, totalSize: 0, sendsEmail: true });
    await processJob({ jobId: 'job', files: [], items: [{ id: `${BASE}/ICE/S1A/talk` }], email: 'someone@example.com', accessToken: 'token', requestedAt: '' });

    expect(getJobStatus('job')?.phase).toBe('failed');
  });

  it('keeps an object with no files', async () => {
    expect(await run([], ['ICE/S1A/talk'])).toContain('ICE/S1A/talk/ro-crate-metadata.json');
  });

  it('keeps a collection with nothing in it', async () => {
    expect(await run([], ['ICE/S1A'])).toEqual(['ICE/S1A/ro-crate-metadata.json', 'ICE/ro-crate-metadata.json']);
  });

  it('never uses a path twice', async () => {
    const paths = await run([
      file('ICE', 'ro-crate-metadata.json'),
      file('ICE', 'notes.txt', 'one'),
      file('ICE', 'notes.txt', 'two'),
      file('ICE', 'notes (2).txt', 'three'),
    ]);

    expect(paths).toHaveLength(5);
    expect(new Set(paths).size).toBe(5);
    expect(paths).toContain('ICE/notes (2).txt');
  });

  it('stops when a collection is inside itself', async () => {
    expect(await run([file('loop/a', 'a.txt')])).toEqual(['loop/a/a.txt', 'loop/a/ro-crate-metadata.json', 'loop/b/ro-crate-metadata.json']);
  });
});

it.each([
  { name: 'leaves out a collection above that needs a login, for someone signed out', accessToken: undefined, phase: 'complete' },
  { name: 'fails when the sign-in has ended', accessToken: 'expired', phase: 'failed' },
])('$name', async ({ accessToken, phase }) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(getEntity).mockImplementation(async (id) => {
    const parent = PARENTS[id];

    return { id, name: id, entityType: ENTITY_TYPE.object, memberOf: parent ? { id: parent, name: parent } : undefined };
  });
  vi.mocked(fetchRoCrateMetadata).mockImplementation(async (id) => {
    if (id === `${BASE}/ICE`) {
      throw new RoCrateApiError(401, 'login required');
    }

    return Buffer.from('{}');
  });
  initJob('job', { totalFiles: 0, totalSize: 0, sendsEmail: false });
  await processJob({ jobId: 'job', files: [], items: [{ id: `${BASE}/ICE/S1A` }], accessToken, requestedAt: '' });

  expect(getJobStatus('job')?.phase).toBe(phase);
});

describe('the email', () => {
  const exportFor = async (email?: string) => {
    initJob('job', { totalFiles: 0, totalSize: 0, sendsEmail: !!email });
    await processJob({ jobId: 'job', files: [], items: [{ id: `${BASE}/ICE` }], email, requestedAt: '' });

    return getJobStatus('job');
  };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fetchRoCrateMetadata).mockImplementation(async () => Buffer.from('{}'));
    vi.mocked(sendDownloadEmail).mockReset().mockResolvedValue(undefined);
    vi.mocked(uploadStreamToS3).mockReset().mockResolvedValue(undefined);
  });

  it('has the link when there is an address', async () => {
    expect(await exportFor('alice@example.com')).toMatchObject({ phase: 'complete', downloadUrl: 'https://example.com/zip' });
    expect(sendDownloadEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'alice@example.com' }));
  });

  it('is not sent when there is no address', async () => {
    expect(await exportFor()).toMatchObject({ phase: 'complete', downloadUrl: 'https://example.com/zip', sendsEmail: false });
    expect(sendDownloadEmail).not.toHaveBeenCalled();
  });

  it('is not sent about a failure when there is no address', async () => {
    vi.mocked(uploadStreamToS3).mockRejectedValue(new Error('full'));

    expect(await exportFor()).toMatchObject({ phase: 'failed', errorMessage: 'Export failed: full' });
    expect(sendDownloadEmail).not.toHaveBeenCalled();
  });
});
