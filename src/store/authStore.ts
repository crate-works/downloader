import { atom, useAtomValue, useSetAtom } from 'jotai';
import type { AuthUser } from '#/shared/types/auth.ts';

// Primitive atoms
const userAtom = atom<AuthUser | null>(null);
const isLoadingAtom = atom(true);
export const wasSignedInAtom = atom(false);

// Derived atoms
const isAuthenticatedAtom = atom((get) => get(userAtom) !== null);

const needsLoginAtom = atom((get) => !get(isLoadingAtom) && !get(isAuthenticatedAtom));

const signInEndedAtom = atom((get) => get(wasSignedInAtom) && get(needsLoginAtom));

// Action atoms
const setUserAtom = atom(null, (_get, set, user: AuthUser | null) => {
  set(userAtom, user);
  set(isLoadingAtom, false);
  if (user) {
    set(wasSignedInAtom, true);
  }
});

const endSignInAtom = atom(null, (_get, set) => {
  set(userAtom, null);
  set(isLoadingAtom, false);
  set(wasSignedInAtom, true);
});

const setLoadingAtom = atom(null, (_get, set, loading: boolean) => {
  set(isLoadingAtom, loading);
});

// Custom hook for convenient access (similar to Zustand's useStore)
export const useAuthStore = () => {
  const user = useAtomValue(userAtom);
  const isAuthenticated = useAtomValue(isAuthenticatedAtom);
  const isLoading = useAtomValue(isLoadingAtom);
  const needsLogin = useAtomValue(needsLoginAtom);
  const signInEnded = useAtomValue(signInEndedAtom);

  const setUser = useSetAtom(setUserAtom);
  const endSignIn = useSetAtom(endSignInAtom);
  const setLoading = useSetAtom(setLoadingAtom);

  return {
    user,
    isAuthenticated,
    isLoading,
    needsLogin,
    signInEnded,
    setUser,
    endSignIn,
    setLoading,
  };
};
