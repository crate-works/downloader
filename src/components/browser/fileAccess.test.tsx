import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
        <Provider store={store}>{node}</Provider>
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

  it('asks someone whose sign-in has ended to log in', () => {
    const html = setup(null)(<FileRow file={APPLIABLE} />);

    expect(html).toContain('Login required');
    expect(applyLink(html)).toBeUndefined();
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
