import type { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getRouter } from '#/router.tsx';
import { getAuthStatus, takeSignedOut } from '#/server/functions/auth.ts';
import { getCapabilities } from '#/server/functions/capabilities.ts';
import { LOGIN_REQUIRED_ERROR } from '#/shared/constants.ts';
import type { JobStatus } from '#/shared/types/index.ts';

const request = vi.hoisted(() => ({ accept: 'text/html' }));

vi.mock('@tanstack/react-start/server', async (original) => ({ ...(await original<object>()), getRequestHeader: () => request.accept }));
vi.mock('#/server/functions/auth.ts', () => ({ getAuthStatus: vi.fn(), takeSignedOut: vi.fn() }));
vi.mock('#/server/functions/capabilities.ts', () => ({ getCapabilities: vi.fn() }));
vi.mock('#/server/functions/blockedMediaTypes.ts', () => ({ getBlockedMediaTypes: async () => [] }));
vi.mock('#/server/functions/sentry.ts', () => ({ getSentryConfig: async () => undefined }));

const JOB_ID = '6f1f7c1e-3c1a-4d43-9a55-0a4b8f3f7c11';

const visitor = ({ signedIn = false, loginRequired = false }) =>
  vi.mocked(getAuthStatus).mockResolvedValue({ authenticated: signedIn, user: signedIn ? { sub: 'alice' } : undefined, loginRequired });

const open = async (address: string, job?: Partial<JobStatus>) => {
  const router = getRouter();
  const { queryClient } = router.options.context as { queryClient: QueryClient };
  queryClient.setQueryData(['jobStatus', JOB_ID], job);
  router.update({ ...router.options, history: createMemoryHistory({ initialEntries: [address] }) });
  await router.load();
  const { _serverResult: result } = router as unknown as { _serverResult?: { type: string; redirect?: Response } };
  if (result?.type === 'redirect') {
    return { redirect: result.redirect?.headers.get('Location') };
  }

  return { html: renderToStaticMarkup(<RouterProvider router={router} />) };
};

const loginFor = (returnTo: string) => `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`;

beforeEach(() => {
  request.accept = 'text/html';
  visitor({});
  vi.mocked(takeSignedOut).mockResolvedValue(false);
  vi.mocked(getCapabilities).mockResolvedValue({ search: { sorts: {}, facets: {}, filters: {} } });
});

const BROWSER = '/browser?page=1&pageSize=50';

describe('opening the downloader signed out', () => {
  it('goes to the browser', async () => {
    expect((await open('/')).redirect).toMatch(/^\/browser/);
    expect((await open(BROWSER)).html).toContain('Browse Collections');
  });

  it.each([BROWSER, `${BROWSER}&id=NT1`, `/export-status?jobId=${JOB_ID}`])('goes straight to the login from %s when LOGIN_REQUIRED is on', async (address) => {
    visitor({ loginRequired: true });

    expect((await open(address)).redirect).toBe(loginFor(address));
  });

  it('goes to the login when the archive answers 401', async () => {
    vi.mocked(getCapabilities).mockRejectedValue(new Error(LOGIN_REQUIRED_ERROR));

    expect((await open(BROWSER)).redirect).toBe(loginFor(BROWSER));
  });

  it.each(['*/*', ''])('gives a health check that accepts %j a page', async (accept) => {
    visitor({ loginRequired: true });
    request.accept = accept;

    expect((await open('/')).html).toContain('Collections Downloader');
  });
});

describe('the start page', () => {
  it('follows signing out', async () => {
    visitor({ loginRequired: true });
    vi.mocked(takeSignedOut).mockResolvedValue(true);
    expect((await open('/')).redirect).toBe('/?signedOut=true');

    const { html } = await open('/?signedOut=true');
    expect(html).toContain('You&#x27;re signed out');
    expect(html).toContain('href="/api/auth/login"');
    expect(html).not.toContain('Browse without signing in');
  });

  it('says what went wrong after a failed login, and tries again for the same place', async () => {
    visitor({ loginRequired: true });
    const { html } = await open(`/?error=access_denied&returnTo=${encodeURIComponent(BROWSER)}`);

    expect(html).toContain('The login was cancelled or refused.');
    expect(html).toContain(`href="${loginFor(BROWSER)}"`);
  });

  it('never shows words from its address', async () => {
    expect((await open(`/?error=${'email_your_password_to_support'}`)).redirect).toBe('/?error=login_failed');
    expect((await open('/?error=login_failed')).html).toContain('Something went wrong while logging you in.');
  });

  it.each([
    ['', '/browser'],
    [`&returnTo=${encodeURIComponent(BROWSER)}`, BROWSER],
    [`&returnTo=${encodeURIComponent('https://evil.example')}`, '/browser'],
  ])('sends someone signed in on instead of asking them to log in (%s)', async (returnTo, address) => {
    visitor({ signedIn: true });

    expect((await open(`/?error=login_expired${returnTo}`)).redirect).toBe(address);
  });

  it('does not get in the way of a link to a collection', async () => {
    vi.mocked(takeSignedOut).mockResolvedValue(true);

    expect((await open('/?id=NT1')).redirect).toBe('/browser?id=NT1');
  });

  it('offers to browse when no login is required', async () => {
    expect((await open('/?signedOut=true')).html).toContain('Browse without signing in');
  });
});

describe('the progress page', () => {
  const progress = async (sendsEmail: boolean, phase: JobStatus['phase']) => {
    const { html } = await open(`/export-status?jobId=${JOB_ID}`, {
      sendsEmail,
      phase,
      failedFiles: [],
      downloadUrl: 'https://bucket.example.com/export.zip',
      memory: { heapUsedMB: 1, heapTotalMB: 1, rssMB: 1 },
    });

    return html;
  };

  it.each(['grouping', 'downloading', 'complete'] as const)('never mentions an email when none is sent (%s)', async (phase) => {
    const html = await progress(false, phase);

    expect(html).toContain('Keep this page&#x27;s address');
    expect(html).toContain('lasts an hour after the zip is ready');
    expect(html).not.toMatch(/email/i);
  });

  it('is unchanged when an email is sent', async () => {
    expect(await progress(true, 'downloading')).toMatch(/You can safely close this page\..*Sending email/s);
    expect(await progress(true, 'complete')).toContain('A copy has also been sent to your email.');
  });
});
