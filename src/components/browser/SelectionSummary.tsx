import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Download, Loader2, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { FileSize } from '#/components/common/FileSize.tsx';
import { LoadingSpinner } from '#/components/common/LoadingSpinner.tsx';
import { LoginLink } from '#/components/common/LoginLink.tsx';
import { Button, buttonVariants } from '#/components/ui/button.tsx';
import { authStatusQueryOptions } from '#/hooks/queries.ts';
import { usePendingLoader } from '#/hooks/usePendingLoader.ts';
import { submitExport } from '#/server/functions/export.ts';
import { plural } from '#/shared/formatters.ts';
import type { AuthUser } from '#/shared/types/auth.ts';
import { useAuthStore } from '#/store/authStore.ts';
import { useSelectionStore } from '#/store/selectionStore.ts';

type SelectionSummaryProps = {
  user?: AuthUser | undefined;
};

const emailSchema = z.string().trim().min(1, 'Email is required').email('Please enter a valid email address');

export const SelectionSummary = ({ user: loadedUser }: SelectionSummaryProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser, isLoading: isCheckingSignIn, signInEnded: endedSinceLoading, endSignIn } = useAuthStore();
  const user = isCheckingSignIn ? loadedUser : currentUser;
  const signInEnded = endedSinceLoading || (!!loadedUser && !user);
  const {
    getSelectedFiles,
    getEmptyCollectionIds,
    getTotalSelectedSize,
    clearSelection,
    getCollectionSelectionState,
    pendingMembers,
    pendingFiles,
    selectedCollections,
    selectedItems,
  } = useSelectionStore();

  const { failedIds, isLoading, retry } = usePendingLoader();

  const [showEmailInput, setShowEmailInput] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (showEmailInput && emailInputRef.current) {
      emailInputRef.current.focus();
    }
  }, [showEmailInput]);

  const selectedFiles = getSelectedFiles();
  const emptyCollectionIds = getEmptyCollectionIds();
  const totalSize = getTotalSelectedSize();
  const tickedCollections = [...selectedCollections].filter((id) => getCollectionSelectionState(id) !== 'none').length;
  const hasPending = pendingMembers.size > 0 || pendingFiles.size > 0;

  const exportMutation = useMutation({
    mutationFn: (email: string | undefined) =>
      submitExport({
        data: {
          files: selectedFiles.map((f) => ({
            id: f.id,
            filename: f.filename,
            size: f.size,
            memberOf: f.memberOf,
          })),
          items: [...selectedItems, ...emptyCollectionIds].map((id) => ({ id })),
          email,
        },
      }),
    onSuccess: (result) => {
      if (!result.success) {
        endSignIn();
        queryClient.invalidateQueries(authStatusQueryOptions);
      } else {
        clearSelection();
        setShowEmailInput(false);
        setEmailInput('');
        navigate({ to: '/export-status', search: { jobId: result.jobId } });
      }
    },
  });

  const handleExport = () => {
    if (!user || user.email) {
      exportMutation.mutate(user?.email);
    } else {
      setShowEmailInput(true);
      setEmailError(null);
    }
  };

  const handleEmailSubmit = () => {
    const result = emailSchema.safeParse(emailInput);

    if (!result.success) {
      setEmailError(result.error.issues[0]?.message ?? 'Invalid email');

      return;
    }

    setEmailError(null);
    exportMutation.mutate(result.data);
  };

  const handleCancelEmailInput = () => {
    setShowEmailInput(false);
    setEmailInput('');
    setEmailError(null);
  };

  const handleClear = () => {
    clearSelection();
  };

  if (selectedFiles.length === 0 && selectedItems.size === 0 && emptyCollectionIds.length === 0 && !hasPending) {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-slate-400 border-t shadow-lg">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">
              {plural(tickedCollections, 'collection')}, {plural(selectedItems.size, 'item')}, {plural(selectedFiles.length, 'file')} selected
            </span>
            <span className="text-sm text-muted-foreground">
              Total: <FileSize bytes={totalSize} className="font-medium" />
            </span>

            {isLoading && (
              <span className="text-sm text-amber-800 flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Loading more...
              </span>
            )}

            {failedIds.length > 0 && (
              <span className="text-sm text-red-900 flex items-center gap-2" role="alert">
                Couldn't load {failedIds[0]}
                {failedIds.length > 1 && ` and ${failedIds.length - 1} more`}
                <Button variant="outline" size="sm" onClick={retry}>
                  Retry
                </Button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleClear} disabled={exportMutation.isPending || (showEmailInput && !signInEnded)}>
              <Trash2 className="h-4 w-4 mr-1" />
              Clear
            </Button>

            {!user && !signInEnded && <LoginLink className={buttonVariants({ variant: 'outline', size: 'sm' })}>Sign in to get it by email</LoginLink>}

            {signInEnded ? (
              <LoginLink className={buttonVariants({ size: 'sm' })}>Sign in again</LoginLink>
            ) : showEmailInput && user ? (
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <input
                      ref={emailInputRef}
                      type="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        setEmailError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleEmailSubmit();
                        } else if (e.key === 'Escape') {
                          handleCancelEmailInput();
                        }
                      }}
                      placeholder="Enter your email address"
                      className="h-8 px-3 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                      disabled={exportMutation.isPending}
                    />
                    <Button size="sm" onClick={handleEmailSubmit} disabled={exportMutation.isPending}>
                      {exportMutation.isPending ? (
                        <>
                          <LoadingSpinner size="sm" className="mr-1" />
                          Submitting...
                        </>
                      ) : (
                        'Submit'
                      )}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleCancelEmailInput} disabled={exportMutation.isPending}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  {emailError && <span className="text-xs text-destructive mt-1">{emailError}</span>}
                </div>
              </div>
            ) : (
              <Button
                size="sm"
                onClick={handleExport}
                disabled={exportMutation.isPending || hasPending}
                title={isLoading ? 'Please wait for all files to load' : failedIds.length > 0 ? 'Retry or untick what failed to load' : undefined}
              >
                {exportMutation.isPending ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-1" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-1" />
                    Export
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {signInEnded ? (
          <p role="alert" className="mt-2 text-sm font-medium">
            Your sign-in has ended, so nothing has been exported. Sign in again to export; your selection will be kept.
          </p>
        ) : (
          !user && <p className="mt-2 text-sm">You're not signed in, so the download link will only be on the progress page.</p>
        )}

        {exportMutation.error && <div className="mt-2 text-sm text-destructive">Error: {exportMutation.error.message}</div>}
      </div>
    </div>
  );
};
