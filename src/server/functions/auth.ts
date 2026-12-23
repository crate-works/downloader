import { createServerFn } from '@tanstack/react-start';
import { deleteCookie } from '@tanstack/react-start/server';
import { config } from '#/server/services/config.ts';
import { cookiePath, getCookie, SIGNED_OUT_COOKIE } from '#/server/services/cookies.ts';
import { getSession } from '#/server/services/session.ts';
import type { AuthStatus } from '#/shared/types/auth.ts';

export const getAuthStatus = createServerFn({ method: 'GET' }).handler(async (): Promise<AuthStatus> => {
  const session = await getSession();

  return { authenticated: !!session, user: session?.user, loginRequired: config.LOGIN_REQUIRED };
});

// Answers yes once.
export const takeSignedOut = createServerFn({ method: 'GET' }).handler((): boolean => {
  if (!getCookie(SIGNED_OUT_COOKIE)) {
    return false;
  }

  deleteCookie(SIGNED_OUT_COOKIE, { path: cookiePath });

  return true;
});
