import type { Entity } from '#/shared/types/entity.ts';
import type { RoCrateFile } from '#/shared/types/file.ts';

export type SortOption<T extends string> = { value: T; label: string };

// Sequence-numbered identifiers and filenames (e.g. NT1-001-002, …-010, …-100)
// are pervasive in the catalogue, so client-side name sorting uses numeric
// collation: `2 < 10 < 100` rather than lexicographic `100 < 2`.
export const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// --- Items within a collection (client-side) --------------------------------
export type ItemSortKey = 'name-asc' | 'name-desc';

export const ITEM_SORT_OPTIONS: SortOption<ItemSortKey>[] = [
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
];

export const DEFAULT_ITEM_SORT: ItemSortKey = 'name-asc';

export const sortItems = (items: Entity[], key: ItemSortKey): Entity[] => {
  return [...items].sort((a, b) => (key === 'name-desc' ? collator.compare(b.name, a.name) : collator.compare(a.name, b.name)));
};

// --- Files within an item (client-side) -------------------------------------
export type FileSortKey = 'name-asc' | 'name-desc' | 'size-desc' | 'size-asc' | 'type-asc';

export const FILE_SORT_OPTIONS: SortOption<FileSortKey>[] = [
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'size-desc', label: 'Size (largest)' },
  { value: 'size-asc', label: 'Size (smallest)' },
  { value: 'type-asc', label: 'Media type' },
];

export const DEFAULT_FILE_SORT: FileSortKey = 'name-asc';

export const sortFiles = (files: RoCrateFile[], key: FileSortKey): RoCrateFile[] => {
  const sorted = [...files];

  switch (key) {
    case 'name-asc':
      return sorted.sort((a, b) => collator.compare(a.name, b.name));
    case 'name-desc':
      return sorted.sort((a, b) => collator.compare(b.name, a.name));
    case 'size-desc':
      return sorted.sort((a, b) => b.size - a.size);
    case 'size-asc':
      return sorted.sort((a, b) => a.size - b.size);
    case 'type-asc':
      // Group by media type, then keep names ordered within each group.
      return sorted.sort((a, b) => collator.compare(a.mediaType, b.mediaType) || collator.compare(a.name, b.name));
  }
};
