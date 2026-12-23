import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#/server/services/oidc.ts', () => ({
  generateState: vi.fn(),
  getAuthorizationUrl: vi.fn(),
  exchangeCodeForTokens: vi.fn(),
  verifyIdToken: vi.fn(),
  getUserInfo: vi.fn(),
  getLogoutUrl: vi.fn(),
}));

const oidc = await import('#/server/services/oidc.ts');
const { Route: LoginRoute } = await import('./login.ts');
const { Route: CallbackRoute } = await import('./callback.ts');
const { Route: LogoutRoute } = await import('./logout.ts');

type Handler = (ctx: { request: Request }) => Promise<Response>;
const handler = (route: unknown): Handler => (route as { options: { server: { handlers: { GET: Handler } } } }).options.server.handlers.GET;

const login = (returnTo?: string, cookie = '') =>
  handler(LoginRoute)({
    request: new Request(`http://localhost:7000/api/auth/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`, { headers: { Cookie: cookie } }),
  });

const callback = (query: string, cookie: string) =>
  handler(CallbackRoute)({
    request: new Request(`http://localhost:7000/api/auth/callback${query}`, { headers: { Cookie: cookie } }),
  });

const setCookies = (response: Response) => response.headers.getSetCookie();
const cookieNamed = (response: Response, name: string) => setCookies(response).find((c) => c.startsWith(`${name}=`));

// Replays Set-Cookie headers the way a browser keeps them.
const jar = (...responses: Response[]) => {
  const cookies = new Map<string, string>();
  for (const response of responses) {
    for (const setCookie of setCookies(response)) {
      const [pair = ''] = setCookie.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      if (/Max-Age=0(;|$)/.test(setCookie)) {
        cookies.delete(name);
      } else {
        cookies.set(name, pair);
      }
    }
  }
  return [...cookies.values()].join('; ');
};

const collectionPage = `/browser?id=${encodeURIComponent('https://catalog.paradisec.org.au/repository/NT1')}`;

describe('sign-in round trip', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(oidc.generateState).mockReturnValue('state-123');
    vi.mocked(oidc.getLogoutUrl).mockResolvedValue('https://idp.example.com/logout');
    vi.mocked(oidc.getAuthorizationUrl).mockImplementation(async (state) => `https://idp.example.com/authorize?state=${state}`);
    vi.mocked(oidc.exchangeCodeForTokens).mockResolvedValue({ access_token: 'access', id_token: 'id', token_type: 'Bearer', expires_in: 3600 });
    vi.mocked(oidc.verifyIdToken).mockResolvedValue({ sub: 'user-1', email: 'user@example.com' });
  });

  it('login sends the visitor to the identity provider', async () => {
    const response = await login();

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://idp.example.com/authorize?state=state-123');
  });

  it('login keeps the return place in a short-lived HttpOnly cookie', async () => {
    const cookie = cookieNamed(await login(collectionPage), 'login_state-123');

    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Max-Age=600');
    expect(cookie).toContain('Path=/');
  });

  const signIn = async (returnTo?: string) => callback('?code=abc&state=state-123', jar(await login(returnTo)));

  it('callback signs the visitor in and forgets the login', async () => {
    const response = await signIn();

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/browser');
    expect(cookieNamed(response, 'access_token')).toBeDefined();
    expect(cookieNamed(response, 'downloader_session')).toBeDefined();
    expect(cookieNamed(response, 'login_state-123')).toContain('Max-Age=0');
  });

  it.each([
    collectionPage,
    '/browser?q=wangka&page=3&pageSize=100&inLanguage=%5B%22Warlpiri%22%5D&sort=name&order=desc',
    '/export-status?jobId=6f1f7c1e-3c1a-4d43-9a55-0a4b8f3f7c11',
  ])('callback returns to %s', async (returnTo) => {
    expect((await signIn(returnTo)).headers.get('Location')).toBe(returnTo);
  });

  it('callback returns to a long search in another script', async () => {
    const returnTo = `/browser?q=${encodeURIComponent('སྐད་'.repeat(60))}`;

    expect((await signIn(returnTo)).headers.get('Location')).toBe(returnTo);
  });

  it('a return place too long for a cookie becomes the plain browser', async () => {
    expect((await signIn(`/browser?q=${'a'.repeat(5000)}`)).headers.get('Location')).toBe('/browser');
  });

  const expectInsideBrowser = (response: Response) => {
    const location = new URL(response.headers.get('Location') ?? '', 'http://localhost:7000');
    expect(location.origin).toBe('http://localhost:7000');
    expect(location.pathname).toBe('/browser');
  };

  const hostile = [
    '//evil.example',
    'https://evil.example/',
    'https://evil.example/browser',
    '/\\evil.example',
    '/.//evil.example',
    '/browser/../..//evil.example',
    '/browser@evil.example',
    '/browser?x=1#@evil.example',
    '\t//evil.example',
    '/api/auth/logout',
    'javascript:alert(1)',
  ];

  it.each([...hostile, '/browser?\r\nLocation: https://evil.example', '/browser?a=1; Domain=evil.example'])(
    'a return place of %j keeps the visitor inside the app',
    async (returnTo) => {
      const started = await login(returnTo);
      expect(cookieNamed(started, 'login_state-123')).toMatch(/^login_state-123=\/browser[^;\s]*; Path=\/; Max-Age=600; HttpOnly; SameSite=Lax$/);

      expectInsideBrowser(await callback('?code=abc&state=state-123', jar(started)));
    },
  );

  it.each([...hostile, '%E0%A4%A'].filter((place) => !place.startsWith('\t')))(
    'a forged return cookie of %j keeps the visitor inside the app',
    async (place) => {
      expectInsideBrowser(await callback('?code=abc&state=state-123', `login_state-123=${place}`));
    },
  );

  it.each([
    ['the identity provider reports an error', '?error=access_denied&error_description=Nope&state=state-123', 'access_denied'],
    ['no code comes back', '?state=state-123', 'login_failed'],
  ])('when %s, callback goes to the start page with the error and the return place', async (_, query, error) => {
    const response = await callback(query, jar(await login(collectionPage)));

    expect(response.headers.get('Location')).toBe(`/?${new URLSearchParams({ error, returnTo: collectionPage })}`);
    expect(cookieNamed(response, 'login_state-123')).toContain('Max-Age=0');
  });

  it.each(['?code=abc&state=other', '?code=abc'])('refuses a login this browser did not start (%s)', async (query) => {
    const response = await callback(query, jar(await login(collectionPage)));

    expect(response.headers.get('Location')).toBe('/?error=login_expired');
    expect(oidc.exchangeCodeForTokens).not.toHaveBeenCalled();
  });

  it('when the token exchange fails, callback goes to the start page with the error', async () => {
    vi.mocked(oidc.exchangeCodeForTokens).mockRejectedValue(new Error('boom'));

    expect((await signIn(collectionPage)).headers.get('Location')).toBe(`/?${new URLSearchParams({ error: 'login_failed', returnTo: collectionPage })}`);
  });

  it('when the login page is unreachable, login goes to the start page with the error', async () => {
    vi.mocked(oidc.getAuthorizationUrl).mockRejectedValue(new Error('down'));

    expect((await login()).headers.get('Location')).toBe(`/?${new URLSearchParams({ error: 'login_unavailable', returnTo: '/browser' })}`);
  });

  it('logins started in two tabs each return to their own place', async () => {
    const first = await login('/browser?id=first');
    vi.mocked(oidc.generateState).mockReturnValue('state-456');
    const second = await login('/browser?id=second');
    const cookies = jar(first, second);

    expect((await callback('?code=abc&state=state-123', cookies)).headers.get('Location')).toBe('/browser?id=first');
    expect((await callback('?code=abc&state=state-456', cookies)).headers.get('Location')).toBe('/browser?id=second');
  });

  it('stops instead of going round again when the browser does not keep the session', async () => {
    const signedIn = await signIn();
    const loggedIn = jar(signedIn)
      .split('; ')
      .filter((cookie) => cookie.startsWith('logged_in'))
      .join('');
    const again = await login(collectionPage, loggedIn);

    expect(again.headers.get('Location')).toBe(`/?${new URLSearchParams({ error: 'login_not_kept', returnTo: collectionPage })}`);
    expect((await login(collectionPage, jar(signedIn, again))).headers.get('Location')).toContain('https://idp.example.com');
  });

  it("uses this app's cookies over another app's on the same domain", async () => {
    const cookies = `${jar(await signIn())}; access_token=other; downloader_session=other`;

    expect((await login(undefined, cookies)).headers.get('Location')).toContain('https://idp.example.com');
  });

  const logout = () => handler(LogoutRoute)({ request: new Request('http://localhost:7000/api/auth/logout') });

  it('logout ends the session and marks the visitor as signed out', async () => {
    const response = await logout();

    expect(response.headers.get('Location')).toBe('https://idp.example.com/logout');
    expect(cookieNamed(response, 'access_token')).toContain('Max-Age=0');
    expect(cookieNamed(response, 'downloader_session')).toContain('Max-Age=0');
    expect(cookieNamed(response, 'signed_out')).toContain('signed_out=1');
  });

  it('logout still ends the session when the identity provider is unreachable', async () => {
    vi.mocked(oidc.getLogoutUrl).mockRejectedValue(new Error('down'));
    const response = await logout();

    expect(response.headers.get('Location')).toBe('/');
    expect(cookieNamed(response, 'downloader_session')).toContain('Max-Age=0');
  });

  it('login forgets that the visitor signed out', async () => {
    expect(cookieNamed(await login(), 'signed_out')).toContain('Max-Age=0');
  });
});
