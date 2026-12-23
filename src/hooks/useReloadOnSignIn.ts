import { useEffect, useRef } from 'react';
import { useAuthStore } from '#/store/authStore.ts';
import { saveSelection } from '#/store/selectionStore.ts';

/** Load everything again after a sign-in in another tab, as it changes which files can be downloaded. */
export const useReloadOnSignIn = () => {
  const { user, isLoading } = useAuthStore();
  const sub = user?.sub ?? null;
  const previous = useRef<string | null>(undefined);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (previous.current !== undefined && sub && sub !== previous.current) {
      saveSelection();
      window.location.reload();
    }
    previous.current = sub;
  }, [sub, isLoading]);
};
