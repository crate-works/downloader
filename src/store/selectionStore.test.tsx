import { createStore, Provider } from 'jotai';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileRow } from '#/components/browser/FileRow.tsx';
import { MimeTypeFilterBar } from '#/components/browser/MimeTypeFilterBar.tsx';
import { ENTITY_TYPE } from '#/shared/types/entity.ts';
import type { Entity, RoCrateFile } from '#/shared/types/index.ts';
import { wasSignedInAtom } from './authStore.ts';
import { blockedMediaTypesAtom, restoreSelection, saveSelection, useSelectionStore } from './selectionStore.ts';

type Selection = ReturnType<typeof useSelectionStore>;

const Probe = ({ onRead }: { onRead: (selection: Selection) => void }) => {
  onRead(useSelectionStore());

  return null;
};

const file = (filename: string, mediaType: string, content = true): RoCrateFile => ({
  id: filename,
  name: filename,
  filename,
  mediaType,
  size: 10,
  memberOf: { id: 'item', name: 'Item' },
  access: { content },
});

const FILES = [
  file('a.wav', 'audio/x-wav'),
  file('a.mxf', 'video/mxf'),
  file('a.mp3', 'audio/mpeg'),
  file('a.txt', 'text/plain'),
  file('denied.wav', 'audio/x-wav', false),
];

const setup = (blockedMediaTypes?: string[]) => {
  const store = createStore();
  if (blockedMediaTypes) {
    store.set(blockedMediaTypesAtom, blockedMediaTypes);
  }

  const render = (node: ReactNode) => renderToStaticMarkup(<Provider store={store}>{node}</Provider>);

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

  return { render, read, store };
};

const setupWithFiles = (blockedMediaTypes?: string[]) => {
  const context = setup(blockedMediaTypes);
  context.read().addFileMetadata(FILES);
  context.read().registerFiles('item', FILES);

  return context;
};

const cases = [
  { name: 'WAV and MXF blocked', blocked: ['audio/x-wav', 'video/mxf'], selectable: ['a.mp3', 'a.txt'] },
  { name: 'only MXF blocked', blocked: ['video/mxf', 'application/mxf'], selectable: ['a.wav', 'a.mp3', 'a.txt'] },
  { name: 'the default', blocked: undefined, selectable: ['a.wav', 'a.mxf', 'a.mp3', 'a.txt'] },
];

describe.each(cases)('selecting files with $name', ({ blocked, selectable }) => {
  it('selects the allowed files of an item and totals their size', () => {
    const { read } = setupWithFiles(blocked);
    read().selectItem('item');

    expect(read().getSelectedFileIds()).toEqual(selectable);
    expect(read().getTotalSelectedSize()).toBe(selectable.length * 10);
    expect(read().getItemSelectionState('item')).toBe('full');
  });

  it('selects the allowed files of a collection', () => {
    const { read } = setupWithFiles(blocked);
    read().registerCollectionMembers('collection', [{ id: 'item' } as Entity]);
    read().selectCollection('collection');

    expect(read().getSelectedFileIds()).toEqual(selectable);
    expect(read().getCollectionSelectionState('collection')).toBe('full');
  });

  it('leaves blocked and denied files out of a range', () => {
    const { read } = setupWithFiles(blocked);
    read().setFilesSelected(
      FILES.map(({ id }) => id),
      true,
    );

    expect([...read().selectedFiles]).toEqual(selectable);
  });

  it('stops exporting a selected file once its type is blocked', () => {
    const { read, store } = setupWithFiles(blocked);
    read().selectItem('item');
    store.set(blockedMediaTypesAtom, ['audio/mpeg']);

    expect(read().getSelectedFileIds()).not.toContain('a.mp3');
  });

  it('offers a file type button for each allowed type', () => {
    const { render } = setupWithFiles(blocked);
    const html = render(
      <MimeTypeFilterBar
        prefetch={{ phase: 'done', loadedItems: 1, totalItems: 1, fileIds: new Set(FILES.map(({ id }) => id)), failedCount: 0, capped: false }}
      />,
    );

    expect([...html.matchAll(/font-mono">([^<]+)/g)].map(([, mediaType]) => mediaType).sort()).toEqual(
      FILES.filter(({ id }) => selectable.includes(id))
        .map(({ mediaType }) => mediaType)
        .sort(),
    );
  });
});

it('ignores the case of the media type the archive reports', () => {
  expect(setup(['audio/wav']).read().isFileIncluded(file('a.wav', 'audio/WAV'))).toBe(false);
});

describe('the badge', () => {
  const badge = (blocked: string[] | undefined, mediaType: string) => {
    const html = setup(blocked).render(<FileRow file={file('a', mediaType)} />);

    return html.match(/>(archival|presentation)</)?.[1];
  };

  it.each([
    { blocked: undefined, mediaType: 'audio/x-wav', expected: 'presentation' },
    { blocked: undefined, mediaType: 'image/tiff', expected: undefined },
    { blocked: ['audio/x-wav'], mediaType: 'audio/x-wav', expected: 'archival' },
    { blocked: ['audio/x-wav'], mediaType: 'audio/mpeg', expected: 'presentation' },
    { blocked: ['text/plain'], mediaType: 'text/plain', expected: 'archival' },
  ])('is $expected for $mediaType when $blocked is blocked', ({ blocked, mediaType, expected }) => {
    expect(badge(blocked, mediaType)).toBe(expected);
  });
});

describe('keeping the selection while logging in', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      removeItem: (key: string) => kept.delete(key),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const comeBack = (before: ReturnType<typeof setup>, isSignedIn = true) => {
    saveSelection(before.store);
    const after = setup();
    restoreSelection(isSignedIn, after.store);

    return after;
  };

  it('brings back the collections, items and files', () => {
    const before = setupWithFiles();
    before.read().registerCollectionMembers('collection', [{ id: 'item' } as Entity]);
    before.read().selectCollection('collection');
    const { read } = comeBack(before);

    expect(read().getSelectedFileIds()).toEqual(before.read().getSelectedFileIds());
    expect(read().getTotalSelectedSize()).toBe(40);
    expect(read().getCollectionSelectionState('collection')).toBe('full');
    expect(read().getItemSelectionState('item')).toBe('full');
  });

  it('keeps a deselected file and a newly opened one out when the item loads again', () => {
    const before = setupWithFiles();
    before.read().selectItem('item');
    before.read().toggleFileSelection('a.mxf');
    const { read } = comeBack(before);
    const files = [...FILES.slice(0, -1), file('denied.wav', 'audio/x-wav')];
    read().addFileMetadata(files);
    read().registerFiles('item', files);

    expect(read().getSelectedFileIds()).toEqual(['a.wav', 'a.mp3', 'a.txt']);
  });

  it('carries on loading an item that had not finished', () => {
    const before = setup();
    before.read().selectItem('item');
    const { read } = comeBack(before);
    expect(read().pendingFiles.size).toBe(1);
    read().addFileMetadata(FILES);
    read().registerFiles('item', FILES);

    expect(read().getSelectedFileIds()).toHaveLength(4);
    expect(read().pendingFiles.size).toBe(0);
  });

  it('brings it back only once', () => {
    const before = setupWithFiles();
    before.read().selectItem('item');
    comeBack(before);
    const later = setup();
    restoreSelection(true, later.store);

    expect(later.read().selectedItems.size).toBe(0);
  });

  it('says so when the browser refuses to store it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('sessionStorage', {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    });
    const before = setupWithFiles();
    before.read().selectItem('item');

    expect(saveSelection(before.store)).toBe(false);
  });

  it('survives a failed login, whose page has nothing selected', () => {
    const before = setupWithFiles();
    before.read().selectItem('item');
    saveSelection(before.store);
    const { read } = comeBack(setup());

    expect(read().getSelectedFileIds()).toHaveLength(4);
  });

  it('keeps restricted files after the sign-in ends and the item reloads signed out', () => {
    const before = setupWithFiles();
    before.store.set(wasSignedInAtom, true);
    before.read().selectItem('item');
    before.read().addFileMetadata(FILES.map((entry) => ({ ...entry, access: { content: false } })));

    expect(comeBack(before).read().getSelectedFileIds()).toEqual(['a.wav', 'a.mxf', 'a.mp3', 'a.txt']);
  });

  it('waits for a sign-in when it was made signed in', () => {
    const before = setupWithFiles();
    before.store.set(wasSignedInAtom, true);
    before.read().selectItem('item');
    expect(comeBack(before, false).read().selectedItems.size).toBe(0);

    const later = setup();
    restoreSelection(true, later.store);
    expect(later.read().getSelectedFileIds()).toHaveLength(4);
  });

  it('does not come back once it has been cleared or exported', () => {
    const before = setupWithFiles();
    before.read().selectItem('item');
    saveSelection(before.store);
    before.read().clearSelection();
    const later = setup();
    restoreSelection(true, later.store);

    expect(later.read().selectedItems.size).toBe(0);
  });

  it('brings back a collection with sub-collections, and its own files', () => {
    const before = setup();
    const inside = (filename: string, id: string) => ({ ...file(filename, 'text/plain'), memberOf: { id, name: id } });
    const sub = { id: 'sub', entityType: ENTITY_TYPE.collection } as Entity;
    const empty = { id: 'empty', entityType: ENTITY_TYPE.collection } as Entity;
    before.read().registerCollectionMembers('top', [sub, empty]);
    before.read().registerCollectionMembers('sub', [{ id: 'talk' } as Entity]);
    before.read().registerCollectionMembers('empty', []);
    for (const [id, files] of Object.entries({ top: [inside('readme.txt', 'top')], sub: [], empty: [], talk: [inside('talk.txt', 'talk')] })) {
      before.read().addFileMetadata(files);
      before.read().registerFiles(id, files);
    }
    before.read().selectCollection('top');
    const { read } = comeBack(before);

    expect(read().getSelectedFileIds().sort()).toEqual(['readme.txt', 'talk.txt']);
    expect(['top', 'sub', 'empty'].map(read().getCollectionSelectionState)).toEqual(['full', 'full', 'full']);
    expect(read().getEmptyCollectionIds()).toEqual(['empty']);
    read().deselectCollection('top');
    expect(read().getSelectedFileIds()).toEqual([]);
  });
});
