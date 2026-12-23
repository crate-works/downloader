import { Link, useSearch } from '@tanstack/react-router';
import { LoginLink } from '#/components/common/LoginLink.tsx';
import { SearchBar } from '#/components/search/SearchBar.tsx';
import { Button, buttonVariants } from '#/components/ui/button.tsx';
import { useAuth } from '#/hooks/useAuth.ts';
import { useLinkedEntityId } from '#/hooks/useLinkedEntityId.ts';

export const Header = () => {
  const { user, isAuthenticated, isLoading, canBrowse, logout } = useAuth();
  const { q } = useSearch({ strict: false });
  const linkedEntityId = useLinkedEntityId();

  return (
    <header className="border-b">
      <div className="container mx-auto flex items-center justify-between px-4 py-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-xl font-semibold">
            Collection Downloader
          </Link>
          {canBrowse && !linkedEntityId && <SearchBar initialQuery={typeof q === 'string' ? q : ''} />}
        </div>
        <nav className="flex items-center gap-4">
          {isLoading ? (
            <span className="text-sm text-muted-foreground">Loading...</span>
          ) : isAuthenticated && user ? (
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">{user.name || user.email || user.sub}</span>
              <Button variant="outline" size="sm" onClick={logout}>
                Sign out
              </Button>
            </div>
          ) : (
            <LoginLink className={buttonVariants({ variant: 'outline', size: 'sm' })}>Sign in</LoginLink>
          )}
        </nav>
      </div>
    </header>
  );
};
