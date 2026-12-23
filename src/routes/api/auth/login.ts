import { createFileRoute } from '@tanstack/react-router';
import { config } from '#/server/services/config.ts';
import { clearCookie, cookiePath, getCookieFromRequest, LOGGED_IN_COOKIE, loginCookie, SIGNED_OUT_COOKIE, serializeCookie } from '#/server/services/cookies.ts';
import { generateState, getAuthorizationUrl } from '#/server/services/oidc.ts';
import { getSession } from '#/server/services/session.ts';
import { loginErrorPath } from '#/shared/paths.ts';
import { returnPlace } from '#/shared/returnPlace.ts';

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const place = returnPlace(new URL(request.url).searchParams.get('returnTo'));
        const state = generateState();
        const headers = new Headers();
        headers.append('Set-Cookie', clearCookie(SIGNED_OUT_COOKIE));

        if (getCookieFromRequest(request, LOGGED_IN_COOKIE) && !(await getSession(request))) {
          console.error('A login finished, but its session cookies did not come back');
          headers.append('Set-Cookie', clearCookie(LOGGED_IN_COOKIE));
          headers.set('Location', loginErrorPath('login_not_kept', place));

          return new Response(null, { status: 302, headers });
        }

        try {
          headers.set('Location', await getAuthorizationUrl(state));
          headers.append(
            'Set-Cookie',
            serializeCookie(loginCookie(state), place, {
              httpOnly: true,
              secure: config.NODE_ENV === 'production',
              sameSite: 'lax',
              path: cookiePath,
              maxAge: 600,
            }),
          );
        } catch (error) {
          console.error('Failed to start login:', error);
          headers.set('Location', loginErrorPath('login_unavailable', place));
        }

        return new Response(null, { status: 302, headers });
      },
    },
  },
});
