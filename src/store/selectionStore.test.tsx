import { createStore, Provider } from 'jotai';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FileRow } from '#/components/browser/FileRow.tsx';
import { MimeTypeFilterBar } from '#/components/browser/MimeTypeFilterBar.tsx';
import type { Entity, RoCrateFile } from '#/shared/types/index.ts';
import { blockedMediaTypesAtom, useSelectionStore } from './selectionStore.ts';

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
  context.read().registerFilesForItem('item', FILES);

  return context;
};

const cases = [
  { name: 'the default list', blocked: undefined, selectable: ['a.mp3', 'a.txt'] },
  { name: 'only MXF blocked', blocked: ['video/mxf', 'application/mxf'], selectable: ['a.wav', 'a.mp3', 'a.txt'] },
  { name: 'nothing blocked', blocked: [], selectable: ['a.wav', 'a.mxf', 'a.mp3', 'a.txt'] },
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
    read().registerItemsForCollection('collection', [{ id: 'item' } as Entity]);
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
  expect(setup().read().isFileIncluded(file('a.wav', 'audio/WAV'))).toBe(false);
});

describe('the badge', () => {
  const badge = (blocked: string[] | undefined, mediaType: string) => {
    const html = setup(blocked).render(<FileRow file={file('a', mediaType)} />);

    return html.match(/>(archival|presentation)</)?.[1];
  };

  it.each([
    { blocked: undefined, mediaType: 'audio/x-wav', expected: 'archival' },
    { blocked: undefined, mediaType: 'image/tiff', expected: 'archival' },
    { blocked: undefined, mediaType: 'audio/mpeg', expected: 'presentation' },
    { blocked: undefined, mediaType: 'text/plain', expected: undefined },
    { blocked: [], mediaType: 'audio/x-wav', expected: 'presentation' },
    { blocked: [], mediaType: 'image/tiff', expected: undefined },
    { blocked: ['text/plain'], mediaType: 'text/plain', expected: 'archival' },
  ])('is $expected for $mediaType when $blocked is blocked', ({ blocked, mediaType, expected }) => {
    expect(badge(blocked, mediaType)).toBe(expected);
  });
});
