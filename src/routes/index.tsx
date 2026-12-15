import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { Button } from '#/components/ui/button.tsx';
import { useAuth } from '#/hooks/useAuth.ts';
import { linkedEntityParam } from '#/lib/searchModel.ts';
import { getAuthStatus } from '#/server/functions/auth.ts';

const HomePage = () => {
  const { login } = useAuth();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">Collections Downloader</h1>
      <p className="max-w-md text-center text-lg text-muted-foreground">
        Browse and download files from RO-Crate based collections. Select the files you need and receive a download link via email.
      </p>
      <Button size="lg" onClick={login}>
        Sign in to get started
      </Button>
    </div>
  );
};

export const Route = createFileRoute('/')({
  validateSearch: z.looseObject({ id: linkedEntityParam }),
  component: HomePage,
  beforeLoad: async ({ search }) => {
    const auth = await getAuthStatus();

    if (auth.authenticated) {
      throw redirect({ to: '/browser', search: { id: search.id } });
    }
  },
});
