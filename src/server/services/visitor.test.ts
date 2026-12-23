import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '#/shared/types/auth.ts';

const cookies = vi.hoisted(() => new Map<string, string>());
vi.mock('@tanstack/react-start/server', () => ({
  getRequest: () => new Request('http://localhost', { headers: { Cookie: [...cookies].map((pair) => pair.join('=')).join('; ') } }),
}));
vi.mock('#/worker/processor.ts', () => ({ processJob: vi.fn(async () => {}) }));

const ALICE = { sub: 'alice', email: 'alice@example.com', name: 'Ŋarra' };
const FILE = { id: 'file', filename: 'a.mp3', size: 10, memberOf: { id: 'item', name: 'Item' } };

const load = async (loginRequired = false) => {
  vi.resetModules();
  vi.stubEnv('LOGIN_REQUIRED', String(loginRequired));
  const [session, visitor, exports, { RoCrateApiError }, { processJob }, { getJobStatus }] = await Promise.all([
    import('./session.ts'),
    import('./visitor.ts'),
    import('./exports.ts'),
    import('./rocrate.ts'),
    import('#/worker/processor.ts'),
    import('#/worker/jobStore.ts'),
  ]);

  const signIn = async (maxAge = 3600, user: AuthUser = ALICE) => {
    cookies.set('access_token', 'token');
    cookies.set('downloader_session', await session.signSession({ user, accessToken: 'token' }, maxAge));
  };

  return { ...session, ...visitor, ...exports, RoCrateApiError, processJob: vi.mocked(processJob), getJobStatus, signIn };
};

beforeEach(() => cookies.clear());

describe('the session', () => {
  it('says who signed in', async () => {
    const { getSession, signIn } = await load();
    await signIn();

    expect(await getSession()).toEqual({ user: ALICE, accessToken: 'token' });
  });

  it('ends when the sign-in does', async () => {
    const { getSession, signIn } = await load();
    await signIn(-1);

    expect(await getSession()).toBeUndefined();
  });

  it.each([
    ['an access token alone', { access_token: 'made-up' }],
    ['the cookies of older versions', { access_token: 'made-up', user_info: '{"sub":"alice"}' }],
    ['an unsigned session', { access_token: 'token', downloader_session: `${btoa('{"alg":"none"}')}.${btoa('{"sub":"alice"}')}.` }],
  ])('is not made by %s', async (_, forged) => {
    const { getSession } = await load();
    for (const [name, value] of Object.entries(forged)) {
      cookies.set(name, value);
    }

    expect(await getSession()).toBeUndefined();
  });

  it('only counts with the access token it was made for', async () => {
    const { getSession, signIn } = await load();
    await signIn();
    cookies.set('access_token', 'another');

    expect(await getSession()).toBeUndefined();
  });
});

describe('asking the archive', () => {
  it('sends the access token of someone signed in', async () => {
    const { asVisitor, signIn } = await load(true);
    await signIn();

    expect(await asVisitor(async (token) => token)).toBe('token');
  });

  it('sends no token for someone signed out', async () => {
    const { asVisitor } = await load();

    expect(await asVisitor(async (token) => token)).toBeUndefined();
  });

  it('is refused to someone signed out when LOGIN_REQUIRED is on, whatever cookie they send', async () => {
    const { asVisitor } = await load(true);
    cookies.set('access_token', 'made-up');
    const request = vi.fn();

    await expect(asVisitor(request)).rejects.toThrow('Login required');
    expect(request).not.toHaveBeenCalled();
  });

  it('needs a login when the archive answers 401 to someone signed out', async () => {
    const { asVisitor, RoCrateApiError } = await load();

    await expect(asVisitor(() => Promise.reject(new RoCrateApiError(401, 'no')))).rejects.toThrow('Login required');
    await expect(asVisitor(() => Promise.reject(new RoCrateApiError(403, 'no')))).rejects.toThrow('no');
  });

  it('does not send someone signed in back to the login on a 401', async () => {
    const { asVisitor, RoCrateApiError, signIn } = await load();
    await signIn();

    await expect(asVisitor(() => Promise.reject(new RoCrateApiError(401, 'no')))).rejects.toThrow('no');
  });
});

describe('starting an export', () => {
  const request = { files: [FILE], items: [] };

  it('emails someone signed in', async () => {
    const { startExport, processJob, getJobStatus, signIn } = await load();
    await signIn();
    const result = await startExport({ ...request, email: ALICE.email });

    expect(processJob).toHaveBeenCalledWith(expect.objectContaining({ email: ALICE.email, accessToken: 'token' }));
    expect(result.success && getJobStatus(result.jobId)?.sendsEmail).toBe(true);
  });

  it("emails the account's own address, whatever the request says", async () => {
    const { startExport, processJob, signIn } = await load();
    await signIn();
    await startExport({ ...request, email: 'victim@example.com' });

    expect(processJob).toHaveBeenCalledWith(expect.objectContaining({ email: ALICE.email }));
  });

  it('emails the typed address when the account has none', async () => {
    const { startExport, processJob, signIn } = await load();
    await signIn(3600, { sub: 'bob' });
    await startExport({ ...request, email: 'bob@example.com' });

    expect(processJob).toHaveBeenCalledWith(expect.objectContaining({ email: 'bob@example.com' }));
  });

  it('runs without an email for someone signed out', async () => {
    const { startExport, processJob, getJobStatus } = await load();
    const result = await startExport(request);

    expect(processJob).toHaveBeenCalledWith(expect.objectContaining({ email: undefined, accessToken: undefined }));
    expect(result.success && getJobStatus(result.jobId)?.sendsEmail).toBe(false);
  });

  it.each([{}, { access_token: 'made-up' }])('never emails an address sent by someone signed out with cookies %j', async (forged: Record<string, string>) => {
    const { startExport, processJob } = await load();
    for (const [name, value] of Object.entries(forged)) {
      cookies.set(name, value);
    }

    expect(await startExport({ ...request, email: 'victim@example.com' })).toEqual({ success: false });
    expect(processJob).not.toHaveBeenCalled();
  });

  it('is refused to someone signed out when LOGIN_REQUIRED is on', async () => {
    const { startExport, processJob } = await load(true);

    expect(await startExport(request)).toEqual({ success: false });
    expect(processJob).not.toHaveBeenCalled();
  });
});
