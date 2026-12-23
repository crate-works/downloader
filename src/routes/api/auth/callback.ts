import { createFileRoute } from '@tanstack/react-router';
import { config } from '#/server/services/config.ts';
import {
  type CookieOptions,
  clearCookie,
  cookiePath,
  getCookieFromRequest,
  LOGGED_IN_COOKIE,
  loginCookie,
  serializeCookie,
} from '#/server/services/cookies.ts';
import { exchangeCodeForTokens, getUserInfo, type UserInfo, verifyIdToken } from '#/server/services/oidc.ts';
import { SESSION_COOKIE, signSession } from '#/server/services/session.ts';
import { appPath, loginErrorPath } from '#/shared/paths.ts';
import { returnPlace } from '#/shared/returnPlace.ts';

const createCookieOptions = (maxAge: number): CookieOptions => ({
  httpOnly: true,
  secure: config.NODE_ENV === 'production',
  sameSite: 'lax',
  path: cookiePath,
  maxAge,
});

export const Route = createFileRoute('/api/auth/callback')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        const error = url.searchParams.get('error');
        const errorDescription = url.searchParams.get('error_description');

        const keptPlace = state ? getCookieFromRequest(request, loginCookie(state)) : undefined;

        const errorRedirect = (code: string): Response => {
          const headers = new Headers({ Location: loginErrorPath(code, keptPlace && returnPlace(keptPlace)) });
          if (state && keptPlace) {
            headers.append('Set-Cookie', clearCookie(loginCookie(state)));
          }

          return new Response(null, { status: 302, headers });
        };

        if (error) {
          console.error('OIDC error:', error, errorDescription);

          return errorRedirect(error);
        }

        if (!code) {
          return errorRedirect('login_failed');
        }

        if (!state || !keptPlace) {
          return errorRedirect('login_expired');
        }

        try {
          const tokens = await exchangeCodeForTokens(code);

          let user: UserInfo;
          if (tokens.id_token) {
            user = await verifyIdToken(tokens.id_token);
          } else {
            user = await getUserInfo(tokens.access_token);
          }

          const maxAge = tokens.expires_in || 3600;
          const cookieOptions = createCookieOptions(maxAge);

          const cookies: string[] = [
            clearCookie(loginCookie(state)),
            serializeCookie(LOGGED_IN_COOKIE, '1', createCookieOptions(30)),
            serializeCookie('access_token', tokens.access_token, cookieOptions),
            serializeCookie(SESSION_COOKIE, await signSession({ user, accessToken: tokens.access_token }, maxAge), cookieOptions),
          ];

          if (tokens.id_token) {
            cookies.push(serializeCookie('id_token', tokens.id_token, cookieOptions));
          }

          const headers = new Headers();
          headers.set('Location', appPath(returnPlace(keptPlace)));
          for (const cookie of cookies) {
            headers.append('Set-Cookie', cookie);
          }

          return new Response(null, {
            status: 302,
            headers,
          });
        } catch (err) {
          console.error('Token exchange error:', err);

          return errorRedirect('login_failed');
        }
      },
    },
  },
});
