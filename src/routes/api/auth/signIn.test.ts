import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#/server/services/oidc.ts', () => ({
  generateState: () => 'state-123',
  getAuthorizationUrl: async (state: string) => `https://idp.example.com/authorize?state=${state}`,
  exchangeCodeForTokens: vi.fn(),
  verifyIdToken: vi.fn(),
  getUserInfo: vi.fn(),
}));

const oidc = await import('#/server/services/oidc.ts');
const { Route: LoginRoute } = await import('./login.ts');
const { Route: CallbackRoute } = await import('./callback.ts');

type Handler = (ctx: { request: Request }) => Promise<Response>;
const handler = (route: unknown): Handler => (route as { options: { server: { handlers: { GET: Handler } } } }).options.server.handlers.GET;

const login = (query = '') => handler(LoginRoute)({ request: new Request(`http://localhost:7000/api/auth/login${query}`) });

const callback = (query: string, cookie: string) =>
  handler(CallbackRoute)({
    request: new Request(`http://localhost:7000/api/auth/callback${query}`, { headers: { Cookie: cookie } }),
  });

const setCookies = (response: Response) => response.headers.getSetCookie();
const cookieNamed = (response: Response, name: string) => setCookies(response).find((c) => c.startsWith(`${name}=`));

// Cookie value as the browser would send it back.
const cookieValue = (setCookie: string | undefined) => setCookie?.split(';')[0];

const collectionId = 'https://catalog.paradisec.org.au/repository/NT1';

describe('sign-in round trip', () => {
  beforeEach(() => {
    vi.mocked(oidc.exchangeCodeForTokens).mockResolvedValue({ access_token: 'access', id_token: 'id', token_type: 'Bearer', expires_in: 3600 });
    vi.mocked(oidc.verifyIdToken).mockResolvedValue({ sub: 'user-1', email: 'user@example.com' });
  });

  it('login sends the visitor to the identity provider', async () => {
    const response = await login();

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://idp.example.com/authorize?state=state-123');
  });

  it('login keeps the entity id for the round trip in a short-lived HttpOnly cookie', async () => {
    const response = await login(`?id=${encodeURIComponent(collectionId)}`);

    const cookie = cookieNamed(response, 'linked_entity');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Max-Age=600');
    expect(cookie).toContain('Path=/');
  });

  const signIn = async (id?: string) => {
    const started = await login(id === undefined ? '' : `?id=${encodeURIComponent(id)}`);
    const cookies = ['oauth_state', 'linked_entity'].map((name) => cookieValue(cookieNamed(started, name))).filter(Boolean);

    return callback('?code=abc&state=state-123', cookies.join('; '));
  };

  it('callback lands on the browser showing the entity the visitor followed a link to', async () => {
    const response = await signIn(collectionId);

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(`/browser?id=${encodeURIComponent(collectionId)}`);
    expect(cookieNamed(response, 'access_token')).toBeDefined();
  });

  it('callback clears the kept entity id', async () => {
    const response = await signIn(collectionId);

    expect(cookieNamed(response, 'linked_entity')).toMatch(/^linked_entity=;.*Max-Age=0/);
  });

  it('callback without a kept entity id lands on the plain browser', async () => {
    const response = await signIn();

    expect(response.headers.get('Location')).toBe('/browser');
  });

  const hostile = ['//evil.example', 'https://evil.example/', '/\\evil.example', '?x=1#@evil.example', 'NT1\r\nLocation: https://evil.example'];

  const expectInsideBrowser = (response: Response) => {
    const location = new URL(response.headers.get('Location') ?? '', 'http://localhost:7000');
    expect(location.origin).toBe('http://localhost:7000');
    expect(location.pathname).toBe('/browser');
  };

  it.each(hostile)('an id of %j keeps the visitor inside the app', async (id) => {
    const response = await signIn(id);

    expectInsideBrowser(response);
    expect(new URL(response.headers.get('Location') ?? '', 'http://localhost:7000').searchParams.get('id')).toBe(id);
  });

  it.each(['//evil.example', 'https:%2F%2Fevil.example', '%E0%A4%A'])('a forged linked_entity cookie of %j keeps the visitor inside the app', async (raw) => {
    const response = await callback('?code=abc&state=state-123', `oauth_state=state-123; linked_entity=${raw}`);

    expectInsideBrowser(response);
  });

  it.each([
    ['the identity provider reports an error', '?error=access_denied&error_description=Nope', 'Nope'],
    ['no code comes back', '?state=state-123', 'No authorization code received'],
    ['the state does not match', '?code=abc&state=other', 'Invalid state parameter'],
  ])('when %s, callback goes to the start page with the error', async (_, query, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await callback(query, `oauth_state=state-123; linked_entity=${encodeURIComponent(collectionId)}`);

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(`/?error=${encodeURIComponent(message)}`);
  });

  it('when the token exchange fails, callback goes to the start page with the error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(oidc.exchangeCodeForTokens).mockRejectedValue(new Error('boom'));
    const response = await signIn(collectionId);

    expect(response.headers.get('Location')).toBe(`/?error=${encodeURIComponent('Authentication failed')}`);
  });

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

  it.each([
    ['the identity provider reports an error', '?error=access_denied&state=state-123'],
    ['the state does not match', '?code=abc&state=other'],
  ])('a plain sign-in after a linked one failed because %s lands on the plain browser', async (_, failedQuery) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const linked = await login(`?id=${encodeURIComponent(collectionId)}`);
    const failed = await callback(failedQuery, jar(linked));
    const plain = await login();

    const response = await callback('?code=abc&state=state-123', jar(linked, failed, plain));

    expect(response.headers.get('Location')).toBe('/browser');
  });
});
