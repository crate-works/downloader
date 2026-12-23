import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTITY_TYPE } from '#/shared/types/entity.ts';

const capabilities = { search: { sorts: {}, facets: { inLanguage: { label: 'Language' } }, filters: { inLanguage: { type: 'string' } } } };

const loadService = async () => {
  vi.resetModules();
  vi.stubEnv('ROCRATE_API_BASE_URL', 'https://api.example.org/v1');
  vi.stubEnv('OIDC_ISSUER', 'https://auth.example.org');
  vi.stubEnv('OIDC_CLIENT_ID', 'client');
  vi.stubEnv('OIDC_CLIENT_SECRET', 'secret');
  vi.stubEnv('OIDC_REDIRECT_URI', 'https://downloader.example.org/callback');
  vi.stubEnv('SESSION_SECRET', 'x'.repeat(32));
  vi.stubEnv('S3_BUCKET', 'bucket');
  vi.stubEnv('EMAIL_FROM', 'downloads@example.org');

  return import('./rocrate.ts');
};

describe('getCapabilities', () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(capabilities)));

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('fetches /capabilities without a token', async () => {
    const { getCapabilities } = await loadService();

    expect(await getCapabilities()).toEqual(capabilities);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.org/v1/capabilities');
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('serves from cache for 5 minutes, then fetches again', async () => {
    const { getCapabilities } = await loadService();

    await getCapabilities();
    vi.advanceTimersByTime(5 * 60 * 1000 - 1);
    await getCapabilities();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await getCapabilities();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares one upstream call between concurrent cold requests', async () => {
    const { getCapabilities } = await loadService();

    const [first, second] = await Promise.all([getCapabilities(), getCapabilities()]);

    expect(first).toEqual(capabilities);
    expect(second).toEqual(capabilities);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fetches again after a failed request', async () => {
    const { getCapabilities } = await loadService();
    fetchMock.mockImplementationOnce(async () => new Response('down', { status: 503 }));

    await expect(getCapabilities()).rejects.toThrow('503');
    expect(await getCapabilities()).toEqual(capabilities);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('uses the token of someone signed in when the archive refuses signed-out requests', async () => {
    const { getCapabilities } = await loadService();
    const refuseSignedOut = async (_url: string, init: RequestInit) =>
      'Authorization' in (init.headers ?? {}) ? new Response(JSON.stringify(capabilities)) : new Response('', { status: 401 });
    fetchMock.mockImplementation(refuseSignedOut as unknown as () => Promise<Response>);

    await expect(getCapabilities()).rejects.toThrow('401');
    expect(await getCapabilities('token')).toEqual(capabilities);
  });
});

describe('getCollectionMembers', () => {
  const entity = (id: string, type: string) => ({ id, name: id, entityType: type });
  const members = [entity('sub', ENTITY_TYPE.collection), entity('object', ENTITY_TYPE.object), entity('readme', ENTITY_TYPE.mediaObject)];

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('returns sub-collections and objects from every page', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const offset = Number(new URL(url).searchParams.get('offset'));

      return new Response(JSON.stringify({ total: members.length, entities: members.slice(offset, offset + 2) }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const { getCollectionMembers } = await loadService();

    expect((await getCollectionMembers('top')).map(({ id }) => id)).toEqual(['sub', 'object']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new URL(fetchMock.mock.calls[0]?.[0] ?? '').searchParams.get('memberOf')).toBe('top');
  });
});
