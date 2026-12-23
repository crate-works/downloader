import { useLocation } from '@tanstack/react-router';
import type { ComponentProps, MouseEvent } from 'react';
import { loginPath } from '#/shared/paths.ts';
import { saveSelection } from '#/store/selectionStore.ts';

type LoginLinkProps = Omit<ComponentProps<'a'>, 'href' | 'onClick'>;

export const LoginLink = ({ children, ...props }: LoginLinkProps) => {
  const returnTo = useLocation({
    // The start page follows a failed login, so it carries where that login was going.
    select: ({ pathname, searchStr, search }) => (pathname === '/' ? (search as { returnTo?: string }).returnTo : pathname + searchStr),
  });

  const handleClick = (event: MouseEvent) => {
    if (!saveSelection() && !window.confirm('Your selection is too big to keep while you sign in. Sign in anyway, and lose it?')) {
      event.preventDefault();
    }
  };

  return (
    <a {...props} href={loginPath(returnTo)} onClick={handleClick}>
      {children}
    </a>
  );
};
