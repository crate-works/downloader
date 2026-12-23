import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { AlertTriangle } from 'lucide-react';
import { z } from 'zod';
import { LoginLink } from '#/components/common/LoginLink.tsx';
import { buttonVariants } from '#/components/ui/button.tsx';
import { linkedEntityParam } from '#/lib/searchModel.ts';
import { getAuthStatus, takeSignedOut } from '#/server/functions/auth.ts';
import { appPath } from '#/shared/paths.ts';
import { returnPlace } from '#/shared/returnPlace.ts';

const UNAVAILABLE = "The login page can't be reached at the moment.";

const LOGIN_ERRORS = {
  access_denied: 'The login was cancelled or refused.',
  login_expired: 'The login took too long, or was started in another browser.',
  login_failed: 'Something went wrong while logging you in.',
  login_not_kept: "The login worked, but your browser didn't keep it. Check that cookies are allowed for this site.",
  login_unavailable: UNAVAILABLE,
  temporarily_unavailable: UNAVAILABLE,
};

const loginErrorCode = z.enum(Object.keys(LOGIN_ERRORS) as (keyof typeof LOGIN_ERRORS)[]);

// Health checks expect a plain page here, so only visits that ask for HTML are sent on.
const isPageVisit = createIsomorphicFn()
  .server(() => getRequestHeader('accept')?.includes('text/html') ?? false)
  .client(() => true);

export const Route = createFileRoute('/')({
  validateSearch: z.looseObject({
    id: linkedEntityParam,
    signedOut: z.boolean().optional().catch(undefined),
    returnTo: z.string().optional().catch(undefined),
    // Anyone can write this address, so it only picks one of our messages.
    error: loginErrorCode.optional().catch('login_failed'),
  }),
  beforeLoad: async ({ search }) => {
    const { authenticated, loginRequired } = await getAuthStatus();

    if (authenticated && search.returnTo) {
      throw redirect({ href: appPath(returnPlace(search.returnTo)), reloadDocument: true });
    }

    const isStartPage = (!authenticated && (search.error || search.signedOut)) || !isPageVisit();

    if (!isStartPage) {
      if (!authenticated && !search.id && (await takeSignedOut())) {
        throw redirect({ to: '/', search: { signedOut: true } });
      }

      throw redirect({ to: '/browser', search: { id: search.id } });
    }

    return { loginRequired };
  },
  component: HomePage,
});

function HomePage() {
  const { error, signedOut } = Route.useSearch();
  const { loginRequired } = Route.useRouteContext();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">Collections Downloader</h1>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {LOGIN_ERRORS[error]} You can try again.
        </p>
      )}
      <p className="max-w-md text-center text-lg text-muted-foreground">
        {signedOut ? "You're signed out." : 'Browse and download files from RO-Crate based collections.'}
      </p>
      <LoginLink className={buttonVariants({ size: 'lg' })}>Sign in</LoginLink>
      {!loginRequired && (
        <Link to="/browser" className="text-sm text-primary hover:underline">
          Browse without signing in
        </Link>
      )}
    </div>
  );
}
