import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { authStatusQueryOptions } from '#/hooks/queries.ts';
import { appPath } from '#/shared/paths.ts';
import { useAuthStore } from '#/store/authStore.ts';

export const useAuth = () => {
  const { user, isAuthenticated, isLoading, setUser } = useAuthStore();

  const { data, isLoading: isCheckingAuth } = useQuery(authStatusQueryOptions);

  useEffect(() => {
    if (data) {
      setUser(data.user ?? null);
    }
  }, [data, setUser]);

  const logout = () => {
    window.location.href = appPath('api/auth/logout');
  };

  return {
    user,
    isAuthenticated,
    isLoading: isLoading || isCheckingAuth,
    canBrowse: data !== undefined && (data.authenticated || !data.loginRequired),
    logout,
  };
};
