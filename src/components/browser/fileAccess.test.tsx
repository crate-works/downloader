import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router';
import { createStore, Provider } from 'jotai';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { filesQueryOptions } from '#/hooks/queries.ts';
import type { AuthUser } from '#/shared/types/auth.ts';
import { ENTITY_TYPE } from '#/shared/types/entity.ts';
import type { RoCrateFile } from '#/shared/types/index.ts';
import { useAuthStore } from '#/store/authStore.ts';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { EssenceRow } from './EssenceRow.tsx';
import { FileList } from './FileList.tsx';
import { FileRow } from './FileRow.tsx';
import { SelectionSummary } from './SelectionSummary.tsx';

const ITEM_ID = 'https://example.org/item';
const APPLY_URL = 'https://rems.example.org/apply-for?resource=restricted';
const ALICE: AuthUser = { sub: 'alice' };

const file = (filename: string, access: RoCrateFile['access']): RoCrateFile => ({
  id: `https://example.org/${filename}`,
  name: filename,
  filename,
  mediaType: 'text/csv',
  size: 1024,
  memberOf: { id: ITEM_ID, name: 'Item' },
  ...(access && { access }),
});

const OPEN = file('open.csv', { content: true });
const APPLIABLE = file('appliable.csv', { content: false, contentAuthorizationUrl: APPLY_URL });
const RESTRICTED = file('restricted.csv', { content: false });

const router = createRouter({
  routeTree: createRootRoute(),
  history: createMemoryHistory({ initialEntries: ['/browser?q=songs&page=3'] }),
});
const LOGIN_HREF = `/api/auth/login?returnTo=${encodeURIComponent('/browser?q=songs&page=3')}`;

const Prepare = ({ user, files }: { user: AuthUser | null | undefined; files: RoCrateFile[] }) => {
  const { setUser } = useAuthStore();
  const { addFileMetadata } = useSelectionStore();
  if (user !== undefined) {
    setUser(user);
  }
  addFileMetadata(files);

  return null;
};

// `undefined` leaves the sign-in status still loading.
const setup = (user: AuthUser | null | undefined, files: RoCrateFile[] = []) => {
  const store = createStore();
  const queryClient = new QueryClient();
  queryClient.setQueryData(filesQueryOptions(ITEM_ID).queryKey, files);

  const render = (node: ReactNode) =>
    renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <RouterContextProvider router={router}>{node}</RouterContextProvider>
        </Provider>
      </QueryClientProvider>,
    );

  render(<Prepare user={user} files={files} />);

  return render;
};

const applyLink = (html: string) => html.match(/<a [^>]*>/)?.[0];

describe('a restricted file', () => {
  it('links someone signed in to its apply page, in a new tab', () => {
    const html = setup(ALICE)(<FileRow file={APPLIABLE} />);

    expect(html).toContain('Apply for access');
    expect(html).not.toContain('Login required');
    expect(applyLink(html)).toContain(`href="${APPLY_URL}"`);
    expect(applyLink(html)).toContain('target="_blank"');
  });

  it('says access is restricted when there is no apply link', () => {
    const html = setup(ALICE)(<FileRow file={RESTRICTED} />);

    expect(html).toContain('Access restricted');
    expect(applyLink(html)).toBeUndefined();
  });

  it('links someone signed out to the login, coming back to the same place', () => {
    const html = setup(null)(<FileRow file={APPLIABLE} />);

    expect(html).toContain('Login required');
    expect(applyLink(html)).toContain(`href="${LOGIN_HREF}"`);
    expect(html).toMatch(/<input[^>]* disabled=""/);
  });

  it('does not ask for a login while the sign-in status is loading', () => {
    expect(setup(undefined)(<FileRow file={APPLIABLE} />)).not.toContain('Login required');
  });

  it('cannot be selected', () => {
    expect(setup(ALICE)(<FileRow file={APPLIABLE} />)).toMatch(/<input[^>]* disabled=""/);
  });

  it('shows the same message when search finds it directly', () => {
    const essence = {
      id: APPLIABLE.id,
      name: APPLIABLE.name,
      entityType: ENTITY_TYPE.mediaObject,
      memberOf: APPLIABLE.memberOf,
      access: { metadata: true, content: false },
      searchExtra: { score: 1, highlight: {} },
    };

    expect(applyLink(setup(ALICE, [APPLIABLE])(<EssenceRow essence={essence} />))).toContain(`href="${APPLY_URL}"`);
  });
});

it('shows no access message on a file that can be downloaded', () => {
  const html = setup(ALICE)(<FileRow file={OPEN} />);

  expect(html).not.toMatch(/Login required|Apply for access|Access restricted/);
});

describe('the notice above the file list', () => {
  it.each([
    [ALICE, [APPLIABLE, RESTRICTED, OPEN], '2 files are restricted'],
    [ALICE, [APPLIABLE, OPEN], '1 file is restricted'],
    [null, [APPLIABLE, RESTRICTED, OPEN], '2 files require login to download'],
    [null, [APPLIABLE, OPEN], '1 file requires login to download'],
  ])('for %o', (user, files, notice) => {
    expect(setup(user, files)(<FileList parentId={ITEM_ID} />)).toContain(`<span>${notice}</span>`);
  });
});

const SelectOpenFile = () => {
  useSelectionStore().setFilesSelected([OPEN.id], true);

  return null;
};

describe('the export bar', () => {
  const bar = (...users: (AuthUser | null)[]) => {
    const render = setup(undefined, [OPEN]);
    render(<SelectOpenFile />);
    for (const user of users) {
      render(<Prepare user={user} files={[]} />);
    }

    return render(<SelectionSummary />);
  };

  it('tells someone signed out where the link will be, and offers a login', () => {
    const html = bar(null);

    expect(html).toContain('the download link will only be on the progress page');
    expect(html).toContain('Sign in to get it by email');
    expect(applyLink(html)).toContain(`href="${LOGIN_HREF}"`);
    expect(html).toContain('Export</button>');
  });

  it('says nothing about it to someone signed in', () => {
    const html = bar(ALICE);

    expect(html).toContain('Export</button>');
    expect(html).not.toMatch(/progress page|Sign in/);
  });

  it('offers a new sign-in instead of an export once a sign-in has ended', () => {
    const html = bar(ALICE, null);

    expect(html).toContain('Your sign-in has ended');
    expect(html).toContain('Sign in again');
    expect(html).not.toContain('Export</button>');
  });

  it('notices a sign-in that ended before the first check of it', () => {
    const render = setup(null, [OPEN]);
    render(<SelectOpenFile />);

    expect(render(<SelectionSummary user={ALICE} />)).toContain('Your sign-in has ended');
  });

  it('goes back to normal when they sign in again', () => {
    expect(bar(ALICE, null, ALICE)).not.toContain('Your sign-in has ended');
  });
});
