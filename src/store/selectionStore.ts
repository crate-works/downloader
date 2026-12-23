import { atom, type Getter, type Setter, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useCallback } from 'react';
import { isCollection } from '#/shared/types/entity.ts';
import type { Entity, RoCrateFile } from '#/shared/types/index.ts';

type SelectionStateType = 'full' | 'partial' | 'none';

export const blockedMediaTypesAtom = atom<string[]>([]);

const isFileBlockedAtom = atom((get) => {
  const blockedMediaTypes = new Set(get(blockedMediaTypesAtom));

  return (file: RoCrateFile): boolean => blockedMediaTypes.has(file.mediaType.toLowerCase());
});

const isFileIncludedAtom = atom((get) => {
  const isFileBlocked = get(isFileBlockedAtom);

  return (file: RoCrateFile): boolean => file.access?.content !== false && !isFileBlocked(file);
});

// Primitive atoms
const selectedCollectionsAtom = atom(new Set<string>());
const selectedItemsAtom = atom(new Set<string>());
const selectedFilesAtom = atom(new Set<string>());

const expandedCollectionsAtom = atom(new Set<string>());
const expandedItemsAtom = atom(new Set<string>());

const pendingMembersAtom = atom(new Set<string>());
const pendingFilesAtom = atom(new Set<string>());
const failedLoadsAtom = atom<ReadonlySet<string>>(new Set<string>());

type CollectionMembers = { collections: string[]; items: string[] };

const collectionMembersAtom = atom(new Map<string, CollectionMembers>());
const filesByParentAtom = atom(new Map<string, string[]>());

const fileMetadataAtom = atom(new Map<string, RoCrateFile>());

// Derived atoms
const selectedFilesListAtom = atom((get) => {
  const isFileIncluded = get(isFileIncludedAtom);
  const selectedFiles = get(selectedFilesAtom);
  const fileMetadata = get(fileMetadataAtom);
  const includedFiles: RoCrateFile[] = [];

  selectedFiles.forEach((fileId) => {
    const file = fileMetadata.get(fileId);
    if (file && isFileIncluded(file)) {
      includedFiles.push(file);
    }
  });

  return includedFiles;
});

const selectedFileIdsAtom = atom((get) => get(selectedFilesListAtom).map((file) => file.id));

const totalSelectedSizeAtom = atom((get) => get(selectedFilesListAtom).reduce((total, file) => total + file.size, 0));

const selectionAtoms = {
  selectedCollections: selectedCollectionsAtom,
  selectedItems: selectedItemsAtom,
  selectedFiles: selectedFilesAtom,
  expandedCollections: expandedCollectionsAtom,
  expandedItems: expandedItemsAtom,
  pendingMembers: pendingMembersAtom,
  pendingFiles: pendingFilesAtom,
};

type SelectionKey = keyof typeof selectionAtoms;

// Returns a copy of the named set to change, copying only the ones a change touches.
type SelectionDraft = (key: SelectionKey) => Set<string>;

const updateSelection = (get: Getter, set: Setter, change: (draft: SelectionDraft) => void) => {
  const copies = new Map<SelectionKey, Set<string>>();

  change((key) => {
    const copy = copies.get(key) ?? new Set(get(selectionAtoms[key]));
    copies.set(key, copy);

    return copy;
  });

  for (const [key, copy] of copies) {
    set(selectionAtoms[key], copy);
  }
};

const loadedTree = (get: Getter, collectionId: string) => {
  const collectionMembers = get(collectionMembersAtom);
  const collectionIds = new Set([collectionId]);
  const itemIds = new Set<string>();

  // A Set's iterator also visits entries added while iterating.
  for (const id of collectionIds) {
    const members = collectionMembers.get(id);
    members?.collections.forEach((subCollectionId) => {
      collectionIds.add(subCollectionId);
    });
    members?.items.forEach((itemId) => {
      itemIds.add(itemId);
    });
  }

  return { collectionIds, itemIds };
};

const addFilesOf = (get: Getter, draft: SelectionDraft, parentId: string) => {
  const fileIds = get(filesByParentAtom).get(parentId);
  if (!fileIds) {
    draft('pendingFiles').add(parentId);

    return;
  }

  const isFileIncluded = get(isFileIncludedAtom);
  const fileMetadata = get(fileMetadataAtom);
  for (const fileId of fileIds) {
    const file = fileMetadata.get(fileId);
    if (file && isFileIncluded(file)) {
      draft('selectedFiles').add(fileId);
    }
  }
};

const removeFilesOf = (get: Getter, draft: SelectionDraft, parentId: string) => {
  draft('pendingFiles').delete(parentId);
  for (const fileId of get(filesByParentAtom).get(parentId) ?? []) {
    draft('selectedFiles').delete(fileId);
  }
};

const addCollection = (get: Getter, draft: SelectionDraft, collectionId: string, justLoaded = false) => {
  const collectionMembers = get(collectionMembersAtom);
  const { collectionIds, itemIds } = loadedTree(get, collectionId);

  for (const id of collectionIds) {
    draft('selectedCollections').add(id);
    if (!collectionMembers.has(id)) {
      draft('pendingMembers').add(id);
    }
    // Its own files were handled when it was ticked, and may have been unticked since.
    if (!(justLoaded && id === collectionId)) {
      addFilesOf(get, draft, id);
    }
  }

  for (const id of itemIds) {
    draft('selectedItems').add(id);
    addFilesOf(get, draft, id);
    if (draft('pendingFiles').has(id)) {
      draft('expandedItems').add(id);
    }
  }
};

// Action atoms
const selectCollectionAtom = atom(null, (get, set, collectionId: string) => {
  updateSelection(get, set, (draft) => {
    draft('expandedCollections').add(collectionId);
    addCollection(get, draft, collectionId);
  });
});

const deselectCollectionAtom = atom(null, (get, set, collectionId: string) => {
  const { collectionIds, itemIds } = loadedTree(get, collectionId);

  updateSelection(get, set, (draft) => {
    for (const id of collectionIds) {
      draft('selectedCollections').delete(id);
      draft('pendingMembers').delete(id);
      removeFilesOf(get, draft, id);
    }
    for (const id of itemIds) {
      draft('selectedItems').delete(id);
      removeFilesOf(get, draft, id);
    }
  });
});

const selectItemAtom = atom(null, (get, set, itemId: string) => {
  updateSelection(get, set, (draft) => {
    draft('selectedItems').add(itemId);
    draft('expandedItems').add(itemId);
    addFilesOf(get, draft, itemId);
  });
});

const deselectItemAtom = atom(null, (get, set, itemId: string) => {
  updateSelection(get, set, (draft) => {
    draft('selectedItems').delete(itemId);
    removeFilesOf(get, draft, itemId);
  });
});

const toggleFileSelectionAtom = atom(null, (get, set, fileId: string) => {
  const selectedFiles = get(selectedFilesAtom);
  const newSet = new Set(selectedFiles);

  if (newSet.has(fileId)) {
    newSet.delete(fileId);
  } else {
    newSet.add(fileId);
  }

  set(selectedFilesAtom, newSet);
});

const setFilesSelectedAtom = atom(null, (get, set, { fileIds, selected }: { fileIds: string[]; selected: boolean }) => {
  const isFileIncluded = get(isFileIncludedAtom);
  const selectedFiles = get(selectedFilesAtom);
  const fileMetadata = get(fileMetadataAtom);
  const newSet = new Set(selectedFiles);

  for (const fileId of fileIds) {
    if (selected) {
      const file = fileMetadata.get(fileId);
      if (!file || isFileIncluded(file)) {
        newSet.add(fileId);
      }
    } else {
      newSet.delete(fileId);
    }
  }

  set(selectedFilesAtom, newSet);
});

// Only a pending collection or item selects what has just loaded, so loading it
// again never brings back something that has since been unticked.
const registerCollectionMembersAtom = atom(null, (get, set, { collectionId, members }: { collectionId: string; members: Entity[] }) => {
  set(
    collectionMembersAtom,
    new Map(get(collectionMembersAtom)).set(collectionId, {
      collections: members.filter(isCollection).map(({ id }) => id),
      items: members.filter((member) => !isCollection(member)).map(({ id }) => id),
    }),
  );

  if (get(pendingMembersAtom).has(collectionId)) {
    updateSelection(get, set, (draft) => {
      draft('pendingMembers').delete(collectionId);
      addCollection(get, draft, collectionId, true);
    });
  }
});

const registerFilesAtom = atom(null, (get, set, { parentId, files }: { parentId: string; files: RoCrateFile[] }) => {
  set(
    filesByParentAtom,
    new Map(get(filesByParentAtom)).set(
      parentId,
      files.map(({ id }) => id),
    ),
  );

  if (get(pendingFilesAtom).has(parentId)) {
    updateSelection(get, set, (draft) => {
      draft('pendingFiles').delete(parentId);
      addFilesOf(get, draft, parentId);
    });
  }
});

const toggleCollectionExpandAtom = atom(null, (get, set, collectionId: string) => {
  const expandedCollections = get(expandedCollectionsAtom);
  const newSet = new Set(expandedCollections);

  if (newSet.has(collectionId)) {
    newSet.delete(collectionId);
  } else {
    newSet.add(collectionId);
  }

  set(expandedCollectionsAtom, newSet);
});

const toggleItemExpandAtom = atom(null, (get, set, itemId: string) => {
  const expandedItems = get(expandedItemsAtom);
  const newSet = new Set(expandedItems);

  if (newSet.has(itemId)) {
    newSet.delete(itemId);
  } else {
    newSet.add(itemId);
  }

  set(expandedItemsAtom, newSet);
});

const setExpandedAtom = (expandedAtom: typeof expandedItemsAtom) =>
  atom(null, (get, set, { id, expanded }: { id: string; expanded: boolean }) => {
    const current = get(expandedAtom);
    if (current.has(id) === expanded) {
      return;
    }

    const next = new Set(current);
    if (expanded) {
      next.add(id);
    } else {
      next.delete(id);
    }
    set(expandedAtom, next);
  });

const setCollectionExpandedAtom = setExpandedAtom(expandedCollectionsAtom);
const setItemExpandedAtom = setExpandedAtom(expandedItemsAtom);

const addFileMetadataAtom = atom(null, (get, set, files: RoCrateFile[]) => {
  const fileMetadata = get(fileMetadataAtom);
  const newMap = new Map(fileMetadata);

  for (const file of files) {
    newMap.set(file.id, file);
  }

  set(fileMetadataAtom, newMap);
});

const clearSelectionAtom = atom(null, (_get, set) => {
  set(selectedCollectionsAtom, new Set());
  set(selectedItemsAtom, new Set());
  set(selectedFilesAtom, new Set());
  set(pendingMembersAtom, new Set());
  set(pendingFilesAtom, new Set());
});

const itemSelectionStateAtom = atom((get) => {
  const selectedItems = get(selectedItemsAtom);
  const pendingFiles = get(pendingFilesAtom);
  const filesByParent = get(filesByParentAtom);
  const selectedFiles = get(selectedFilesAtom);
  const fileMetadata = get(fileMetadataAtom);
  const isFileIncluded = get(isFileIncludedAtom);

  return (itemId: string): SelectionStateType => {
    const fileIds = filesByParent.get(itemId) ?? [];

    if (!selectedItems.has(itemId)) {
      return fileIds.some((fileId) => selectedFiles.has(fileId)) ? 'partial' : 'none';
    }

    if (fileIds.length === 0 && pendingFiles.has(itemId)) {
      return 'full';
    }

    const allFilesSelected = fileIds.every((fileId) => {
      const file = fileMetadata.get(fileId);
      if (file && !isFileIncluded(file)) return true;

      return selectedFiles.has(fileId);
    });

    return allFilesSelected ? 'full' : 'partial';
  };
});

const collectionSelectionStateAtom = atom((get) => {
  const selectedCollections = get(selectedCollectionsAtom);
  const collectionMembers = get(collectionMembersAtom);
  const filesByParent = get(filesByParentAtom);
  const selectedFiles = get(selectedFilesAtom);
  const fileMetadata = get(fileMetadataAtom);
  const isFileIncluded = get(isFileIncludedAtom);
  const getItemState = get(itemSelectionStateAtom);

  const getState = (collectionId: string, seen: Set<string>): SelectionStateType => {
    seen.add(collectionId);

    const isSelected = selectedCollections.has(collectionId);
    const members = collectionMembers.get(collectionId);
    let all = isSelected || (!!members && filesByParent.has(collectionId));
    let some = false;
    const isPartial = (state: SelectionStateType) => {
      all &&= state === 'full';
      some ||= state !== 'none';

      return some && !all;
    };

    for (const itemId of members?.items ?? []) {
      if (isPartial(getItemState(itemId))) return 'partial';
    }

    for (const fileId of filesByParent.get(collectionId) ?? []) {
      const file = fileMetadata.get(fileId);
      if (file && !isFileIncluded(file)) continue;
      if (isPartial(selectedFiles.has(fileId) ? 'full' : 'none')) return 'partial';
    }

    for (const subCollectionId of members?.collections ?? []) {
      if (seen.has(subCollectionId)) continue;
      if (isPartial(getState(subCollectionId, seen))) return 'partial';
    }

    return all && (some || isSelected) ? 'full' : 'none';
  };

  return (collectionId: string): SelectionStateType => getState(collectionId, new Set());
});

const emptyCollectionIdsAtom = atom((get) => {
  const collectionMembers = get(collectionMembersAtom);
  const filesByParent = get(filesByParentAtom);
  const selectedFiles = get(selectedFilesAtom);
  const getState = get(collectionSelectionStateAtom);

  return [...get(selectedCollectionsAtom)].filter((id) => {
    const members = collectionMembers.get(id);
    const hasMembers = !members || members.collections.length + members.items.length > 0;

    return !hasMembers && getState(id) === 'full' && !filesByParent.get(id)?.some((fileId) => selectedFiles.has(fileId));
  });
});

// Custom hook for convenient access (similar to Zustand's useStore)
export const useSelectionStore = () => {
  const [selectedCollections] = useAtom(selectedCollectionsAtom);
  const [selectedItems] = useAtom(selectedItemsAtom);
  const [selectedFiles] = useAtom(selectedFilesAtom);
  const [expandedCollections] = useAtom(expandedCollectionsAtom);
  const [expandedItems] = useAtom(expandedItemsAtom);
  const [pendingMembers] = useAtom(pendingMembersAtom);
  const [pendingFiles] = useAtom(pendingFilesAtom);
  const [failedLoads, setFailedLoads] = useAtom(failedLoadsAtom);
  const [fileMetadata] = useAtom(fileMetadataAtom);

  const selectCollection = useSetAtom(selectCollectionAtom);
  const deselectCollection = useSetAtom(deselectCollectionAtom);
  const selectItem = useSetAtom(selectItemAtom);
  const deselectItem = useSetAtom(deselectItemAtom);
  const toggleFileSelection = useSetAtom(toggleFileSelectionAtom);
  const setFilesSelected = useSetAtom(setFilesSelectedAtom);
  const registerCollectionMembers = useSetAtom(registerCollectionMembersAtom);
  const registerFiles = useSetAtom(registerFilesAtom);
  const toggleCollectionExpand = useSetAtom(toggleCollectionExpandAtom);
  const toggleItemExpand = useSetAtom(toggleItemExpandAtom);
  const setCollectionExpanded = useSetAtom(setCollectionExpandedAtom);
  const setItemExpanded = useSetAtom(setItemExpandedAtom);
  const addFileMetadata = useSetAtom(addFileMetadataAtom);
  const clearSelection = useSetAtom(clearSelectionAtom);

  const getCollectionSelectionState = useAtomValue(collectionSelectionStateAtom);
  const getItemSelectionState = useAtomValue(itemSelectionStateAtom);
  const isFileBlocked = useAtomValue(isFileBlockedAtom);
  const isFileIncluded = useAtomValue(isFileIncludedAtom);
  const emptyCollectionIds = useAtomValue(emptyCollectionIdsAtom);
  const selectedFilesList = useAtomValue(selectedFilesListAtom);
  const selectedFileIds = useAtomValue(selectedFileIdsAtom);
  const totalSelectedSize = useAtomValue(totalSelectedSizeAtom);

  return {
    // State
    selectedCollections,
    selectedItems,
    selectedFiles,
    expandedCollections,
    expandedItems,
    pendingMembers,
    pendingFiles,
    failedLoads,
    fileMetadata,

    // Actions
    selectCollection,
    deselectCollection,
    selectItem,
    deselectItem,
    toggleFileSelection,
    setFilesSelected: useCallback((fileIds: string[], selected: boolean) => setFilesSelected({ fileIds, selected }), [setFilesSelected]),
    registerCollectionMembers: useCallback(
      (collectionId: string, members: Entity[]) => registerCollectionMembers({ collectionId, members }),
      [registerCollectionMembers],
    ),
    registerFiles: useCallback((parentId: string, files: RoCrateFile[]) => registerFiles({ parentId, files }), [registerFiles]),
    toggleCollectionExpand,
    toggleItemExpand,
    setCollectionExpanded: useCallback((id: string, expanded: boolean) => setCollectionExpanded({ id, expanded }), [setCollectionExpanded]),
    setItemExpanded: useCallback((id: string, expanded: boolean) => setItemExpanded({ id, expanded }), [setItemExpanded]),
    addFileMetadata,
    clearSelection,
    setFailedLoads,

    // Derived
    getEmptyCollectionIds: () => emptyCollectionIds,
    getSelectedFiles: () => selectedFilesList,
    getSelectedFileIds: () => selectedFileIds,
    getTotalSelectedSize: () => totalSelectedSize,
    isFileBlocked,
    isFileIncluded,
    getCollectionSelectionState,
    getItemSelectionState,
  };
};
