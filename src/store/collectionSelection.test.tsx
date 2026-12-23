import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router';
import { createStore, Provider } from 'jotai';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CollectionItem } from '#/components/browser/CollectionItem.tsx';
import { SelectionSummary } from '#/components/browser/SelectionSummary.tsx';
import { filesQueryOptions, membersQueryOptions } from '#/hooks/queries.ts';
import { ENTITY_TYPE, type Entity } from '#/shared/types/entity.ts';
import type { RoCrateFile } from '#/shared/types/file.ts';
import { useSelectionStore } from './selectionStore.ts';

type Selection = ReturnType<typeof useSelectionStore>;

const Probe = ({ onRead }: { onRead: (selection: Selection) => void }) => {
  onRead(useSelectionStore());

  return null;
};

const collection = (id: string): Entity => ({ id, name: id, entityType: ENTITY_TYPE.collection });
const object = (id: string): Entity => ({ id, name: id, entityType: ENTITY_TYPE.object });
const file = (id: string, parentId: string): RoCrateFile => ({
  id,
  name: id,
  filename: id,
  mediaType: 'text/plain',
  size: 10,
  memberOf: { id: parentId, name: parentId },
});

const MEMBERS: Record<string, Entity[]> = {
  top: [object('manuals'), collection('sub')],
  sub: [object('talk-1'), object('talk-2'), collection('deep')],
  deep: [object('talk-3')],
};

const FILES: Record<string, RoCrateFile[]> = {
  top: [file('readme.html', 'top')],
  sub: [],
  deep: [file('deep.txt', 'deep')],
  manuals: [file('manual.txt', 'manuals')],
  'talk-1': [file('talk-1.txt', 'talk-1')],
  'talk-2': [file('talk-2.txt', 'talk-2')],
  'talk-3': [file('talk-3.txt', 'talk-3')],
};

const EVERY_FILE = Object.values(FILES)
  .flat()
  .map(({ id }) => id)
  .sort();

const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ['/browser'] }) });

const setup = () => {
  const store = createStore();
  const queryClient = new QueryClient();

  const render = (node: ReactNode) =>
    renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <RouterContextProvider router={router}>{node}</RouterContextProvider>
        </Provider>
      </QueryClientProvider>,
    );

  const read = () => {
    let selection: Selection | undefined;
    render(
      <Probe
        onRead={(value) => {
          selection = value;
        }}
      />,
    );
    if (!selection) {
      throw new Error('The store did not render');
    }

    return selection;
  };

  const loadMembers = (id: string, members = MEMBERS[id] ?? []) => {
    queryClient.setQueryData(membersQueryOptions(id).queryKey, members);
    read().registerCollectionMembers(id, members);
  };

  const loadFiles = (id: string, files = FILES[id] ?? []) => {
    queryClient.setQueryData(filesQueryOptions(id).queryKey, files);
    read().addFileMetadata(files);
    read().registerFiles(id, files);
  };

  const loadEverything = () => {
    for (const id of Object.keys(MEMBERS)) {
      loadMembers(id);
    }
    for (const id of Object.keys(FILES)) {
      loadFiles(id);
    }
  };

  const selected = () => read().getSelectedFileIds().sort();
  const state = (id: string) => read().getCollectionSelectionState(id);
  const isLoading = () => {
    const { pendingMembers, pendingFiles } = read();

    return pendingMembers.size + pendingFiles.size > 0;
  };

  return { render, read, loadMembers, loadFiles, loadEverything, selected, state, isLoading };
};

describe('ticking a collection', () => {
  it('selects every file below it, at any depth', () => {
    const { read, loadEverything, selected, state } = setup();
    loadEverything();
    read().selectCollection('top');

    expect(selected()).toEqual(EVERY_FILE);
    expect(read().getTotalSelectedSize()).toBe(EVERY_FILE.length * 10);
    expect([...read().selectedItems].sort()).toEqual(['manuals', 'talk-1', 'talk-2', 'talk-3']);
    expect(['top', 'sub', 'deep'].map(state)).toEqual(['full', 'full', 'full']);
  });

  it('selects what loads afterwards, and is loading until all of it has', () => {
    const { read, loadMembers, loadFiles, selected, state, isLoading } = setup();
    read().selectCollection('top');

    for (const id of Object.keys(MEMBERS)) {
      expect(isLoading()).toBe(true);
      loadMembers(id);
    }
    for (const id of Object.keys(FILES)) {
      expect(isLoading()).toBe(true);
      loadFiles(id);
    }

    expect(isLoading()).toBe(false);
    expect(selected()).toEqual(EVERY_FILE);
    expect(state('top')).toBe('full');
  });

  it('deselects everything below it when unticked', () => {
    const { read, loadEverything, selected, state } = setup();
    loadEverything();
    read().selectCollection('top');
    read().deselectCollection('top');

    expect(selected()).toEqual([]);
    expect(read().selectedItems.size + read().selectedCollections.size).toBe(0);
    expect(['top', 'sub', 'deep'].map(state)).toEqual(['none', 'none', 'none']);
  });

  it('selects only what is below a sub-collection', () => {
    const { read, loadEverything, selected, state } = setup();
    loadEverything();
    read().selectCollection('sub');

    expect(selected()).toEqual(['deep.txt', 'talk-1.txt', 'talk-2.txt', 'talk-3.txt']);
    expect(['top', 'sub', 'deep'].map(state)).toEqual(['partial', 'full', 'full']);
  });

  it('counts a file once when its collection and sub-collection are both ticked', () => {
    const { read, loadEverything, selected } = setup();
    loadEverything();
    read().selectCollection('sub');
    read().selectCollection('top');

    expect(selected()).toEqual(EVERY_FILE);
    expect(read().getTotalSelectedSize()).toBe(EVERY_FILE.length * 10);
  });

  it('stops when a collection is inside itself', () => {
    const { read, loadMembers, loadFiles, selected, state, isLoading, render } = setup();
    loadMembers('top', [collection('sub')]);
    loadMembers('sub', [collection('top')]);
    loadFiles('top');
    loadFiles('sub');
    read().selectCollection('top');
    read().setCollectionExpanded('sub', true);

    expect(selected()).toEqual(['readme.html']);
    expect(state('top')).toBe('full');
    expect(isLoading()).toBe(false);
    expect(render(<CollectionItem collectionId="top" collection={collection('top')} />)).toContain('Select sub');
  });
});

describe('ticking a collection before it has loaded', () => {
  it('keeps a file unticked when the rest of its collection loads', () => {
    const { read, loadMembers, loadFiles, selected } = setup();
    read().selectCollection('top');
    loadFiles('top');
    read().toggleFileSelection('readme.html');
    loadMembers('top');

    expect(selected()).not.toContain('readme.html');
  });

  it('says so on the row when it could not be loaded', () => {
    const { read, render } = setup();
    read().selectCollection('sub');
    read().setFailedLoads(new Set(['sub']));

    expect(render(<CollectionItem collectionId="sub" collection={collection('sub')} />)).toContain('load</span>');
  });

  it('leaves the sub-collections below it closed', () => {
    const { read, loadMembers } = setup();
    read().selectCollection('top');
    loadMembers('top');
    loadMembers('sub');

    expect([...read().expandedCollections]).toEqual(['top']);
  });
});

describe('a ticked collection with nothing to download', () => {
  const empty = (files: RoCrateFile[]) => {
    const context = setup();
    context.loadMembers('top', [collection('sub'), object('manuals')]);
    context.loadMembers('sub', []);
    context.loadFiles('top');
    context.loadFiles('sub', files);
    context.loadFiles('manuals');

    return context;
  };

  it.each([
    { name: 'no files', files: [] },
    { name: 'only a restricted file', files: [{ ...file('secret.txt', 'sub'), access: { content: false } }] },
  ])('is still exported, with $name', ({ files }) => {
    const { read, render } = empty(files);
    read().selectCollection('top');
    expect(read().getEmptyCollectionIds()).toEqual(['sub']);

    read().deselectCollection('top');
    expect(read().getEmptyCollectionIds()).toEqual([]);
    read().selectCollection('sub');
    expect(read().getEmptyCollectionIds()).toEqual(['sub']);
    expect(render(<SelectionSummary />)).toContain('Export');
  });

  it('is not exported once its only file is unticked', () => {
    const { read } = empty([file('a.txt', 'sub')]);
    read().selectCollection('sub');
    expect(read().getEmptyCollectionIds()).toEqual([]);
    read().toggleFileSelection('a.txt');

    expect(read().getEmptyCollectionIds()).toEqual([]);
  });
});

describe('the tick on a collection', () => {
  it('is full when everything below was ticked piece by piece', () => {
    const { read, loadEverything, state } = setup();
    loadEverything();
    read().selectCollection('sub');
    read().selectItem('manuals');
    expect(state('top')).toBe('partial');
    read().setFilesSelected(['readme.html'], true);

    expect(state('top')).toBe('full');
  });

  it('is not full while it is unknown whether there is more below', () => {
    const { read, loadMembers, loadFiles, state } = setup();
    loadMembers('top', [object('manuals')]);
    loadFiles('manuals');
    read().selectItem('manuals');

    expect(state('top')).toBe('partial');
  });

  it('is partial all the way up when one object below is unticked', () => {
    const { read, loadEverything, state } = setup();
    loadEverything();
    read().selectCollection('top');
    read().deselectItem('talk-3');

    expect(['top', 'sub', 'deep'].map(state)).toEqual(['partial', 'partial', 'partial']);
  });

  it('is partial when only a file directly in it is selected', () => {
    const { read, loadEverything, state } = setup();
    loadEverything();
    read().setFilesSelected(['deep.txt'], true);

    expect(['top', 'sub', 'deep'].map(state)).toEqual(['partial', 'partial', 'partial']);
  });

  it('is empty once everything below has been unticked', () => {
    const { read, loadEverything, state } = setup();
    loadEverything();
    read().selectCollection('sub');
    read().deselectCollection('deep');
    read().deselectItem('talk-1');
    read().deselectItem('talk-2');

    expect(['top', 'sub'].map(state)).toEqual(['none', 'none']);
  });

  it('keeps an object unticked when its collection is shown again', () => {
    const { read, loadEverything, loadMembers, selected } = setup();
    loadEverything();
    read().selectCollection('top');
    read().deselectItem('talk-1');
    loadMembers('sub');

    expect(selected()).not.toContain('talk-1.txt');
  });
});

describe('an open collection', () => {
  const show = (members: Entity[], files: RoCrateFile[]) => {
    const { read, loadMembers, loadFiles, render } = setup();
    loadMembers('top', members);
    loadFiles('top', files);
    read().setCollectionExpanded('top', true);

    return render(<CollectionItem collectionId="top" collection={collection('top')} />);
  };

  const rows = (html: string) => [...html.matchAll(/aria-label="Select ([^"]+)"/g)].map(([, name]) => name);

  it('lists sub-collections, then objects, then files', () => {
    const html = show([object('a-object'), collection('z-sub'), collection('b-sub')], [file('0.txt', 'top')]);

    expect(rows(html)).toEqual(['top', 'b-sub', 'z-sub', 'a-object', '0.txt']);
    expect(html).toContain('2 sub-collections, 1 item');
  });

  it.each([
    { name: 'only sub-collections', members: [collection('sub')], files: [] },
    { name: 'only files', members: [], files: [file('a.txt', 'top')] },
  ])('is not called empty with $name', ({ members, files }) => {
    expect(show(members, files)).not.toMatch(/No items|No files/);
  });

  it('says when it is empty', () => {
    expect(show([], [])).toContain('No items found in this collection.');
  });

  it('shows no file list or sub-collection count when it has only objects', () => {
    const html = show([object('one'), object('two')], []);

    expect(html).toContain('>2 items<');
    expect(html).not.toMatch(/sub-collection|No files|available/);
  });
});
