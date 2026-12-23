import { createFileRoute } from '@tanstack/react-router';
import { clearCookie, cookiePath, getCookieFromRequest, LOGGED_IN_COOKIE, SIGNED_OUT_COOKIE, serializeCookie } from '#/server/services/cookies.ts';
import { getLogoutUrl } from '#/server/services/oidc.ts';
import { SESSION_COOKIE } from '#/server/services/session.ts';
import { appPath } from '#/shared/paths.ts';

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const idToken = getCookieFromRequest(request, 'id_token');
        const logoutUrl = await getLogoutUrl(idToken).catch((error) => {
          console.error('Failed to end the login at the identity provider:', error);

          return appPath();
        });

        const cookies = [
          clearCookie('access_token'),
          clearCookie('id_token'),
          clearCookie(SESSION_COOKIE),
          clearCookie(LOGGED_IN_COOKIE),
          serializeCookie(SIGNED_OUT_COOKIE, '1', { httpOnly: true, sameSite: 'lax', path: cookiePath, maxAge: 600 }),
        ];

        const headers = new Headers();
        headers.set('Location', logoutUrl);
        for (const cookie of cookies) {
          headers.append('Set-Cookie', cookie);
        }

        return new Response(null, {
          status: 302,
          headers,
        });
      },
    },
  },
});
