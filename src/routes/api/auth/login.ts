import { createFileRoute } from '@tanstack/react-router';
import { config } from '#/server/services/config.ts';
import { type CookieOptions, cookiePath, LINKED_ENTITY_COOKIE, serializeCookie } from '#/server/services/cookies.ts';
import { generateState, getAuthorizationUrl } from '#/server/services/oidc.ts';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax',
  path: cookiePath,
  maxAge: 600,
};

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const state = generateState();
        const authUrl = await getAuthorizationUrl(state);
        const linkedEntityId = new URL(request.url).searchParams.get('id');

        const headers = new Headers();
        headers.set('Location', authUrl);
        headers.append('Set-Cookie', serializeCookie('oauth_state', state, cookieOptions));
        headers.append(
          'Set-Cookie',
          linkedEntityId
            ? serializeCookie(LINKED_ENTITY_COOKIE, encodeURIComponent(linkedEntityId), cookieOptions)
            : serializeCookie(LINKED_ENTITY_COOKIE, '', { path: cookiePath, maxAge: 0 }),
        );

        return new Response(null, { status: 302, headers });
      },
    },
  },
});
