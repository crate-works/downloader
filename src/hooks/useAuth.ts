import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { authStatusQueryOptions } from '#/hooks/queries.ts';
import { useLinkedEntityId } from '#/hooks/useLinkedEntityId.ts';
import { appPath } from '#/shared/paths.ts';
import { useAuthStore } from '#/store/authStore.ts';

export const useAuth = () => {
  const { user, isAuthenticated, isLoading, setUser } = useAuthStore();
  const linkedEntityId = useLinkedEntityId();

  const { data, isLoading: isCheckingAuth } = useQuery(authStatusQueryOptions);

  useEffect(() => {
    if (!isCheckingAuth) {
      setUser(data?.user ?? null);
    }
  }, [data, isCheckingAuth, setUser]);

  const login = () => {
    window.location.href = appPath('api/auth/login') + (linkedEntityId ? `?id=${encodeURIComponent(linkedEntityId)}` : '');
  };

  const logout = () => {
    window.location.href = appPath('api/auth/logout');
  };

  return {
    user,
    isAuthenticated,
    isLoading: isLoading || isCheckingAuth,
    login,
    logout,
  };
};
