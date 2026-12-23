import { redirect } from '@tanstack/react-router';
import { getAuthStatus } from '#/server/functions/auth.ts';
import { LOGIN_REQUIRED_ERROR } from '#/shared/constants.ts';
import { appPath, loginPath } from '#/shared/paths.ts';
import type { AuthStatus } from '#/shared/types/auth.ts';
import { forgetSavedSelection, saveSelection } from '#/store/selectionStore.ts';

type RouteVisit = { location: { pathname: string; searchStr: string }; preload: boolean };

export const isLoginRequired = (error: unknown): boolean => error instanceof Error && error.message === LOGIN_REQUIRED_ERROR;

export const loginRedirect = ({ location, preload }: RouteVisit) => {
  if (typeof window !== 'undefined' && !preload) {
    saveSelection();
  }

  return redirect({ href: loginPath(location.pathname + location.searchStr), reloadDocument: true });
};

export const checkLogin = async (visit: RouteVisit): Promise<AuthStatus> => {
  const status = await getAuthStatus();

  if (!status.authenticated && status.loginRequired) {
    throw loginRedirect(visit);
  }

  return status;
};

let isLeaving = false;

/** The browser's Back button can bring the page back exactly as it was left for the login. */
export const resumePage = (event: PageTransitionEvent): void => {
  if (event.persisted) {
    isLeaving = false;
    forgetSavedSelection();
  }
};

export const orLogin = async <T>(request: Promise<T>): Promise<T> => {
  try {
    return await request;
  } catch (error) {
    if (isLoginRequired(error) && typeof window !== 'undefined' && !isLeaving) {
      isLeaving = true;
      saveSelection();
      const { pathname, search } = window.location;
      window.location.assign(loginPath(`/${pathname.slice(appPath().length)}${search}`));
    }

    throw error;
  }
};
