import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { EntityBadge } from '#/components/common/EntityBadge.tsx';
import { LoadingSpinner } from '#/components/common/LoadingSpinner.tsx';
import { SortPicker } from '#/components/common/SortPicker.tsx';
import { Button } from '#/components/ui/button.tsx';
import { Checkbox } from '#/components/ui/checkbox.tsx';
import { filesQueryOptions } from '#/hooks/queries.ts';
import { useCollectionMembers } from '#/hooks/useCollectionMembers.ts';
import { useEntity } from '#/hooks/useEntity.ts';
import { type RangeCheckboxClick, useRangeSelect } from '#/hooks/useRangeSelect.ts';
import { DEFAULT_ITEM_SORT, ITEM_SORT_OPTIONS, type ItemSortKey, sortItems } from '#/lib/sort.ts';
import { plural } from '#/shared/formatters.ts';
import { isCollection } from '#/shared/types/entity.ts';
import type { Entity } from '#/shared/types/index.ts';
import { useSelectionStore } from '#/store/selectionStore.ts';
import { FileList } from './FileList.tsx';
import { ItemRow } from './ItemRow.tsx';

const NO_ANCESTORS: string[] = [];

type CollectionItemProps = {
  collectionId: string;
  collection?: Entity | undefined;
  onCheckboxClick?: RangeCheckboxClick;
  ancestorIds?: string[];
};

export const CollectionItem = ({ collectionId, collection, onCheckboxClick, ancestorIds = NO_ANCESTORS }: CollectionItemProps) => {
  const {
    expandedCollections,
    pendingMembers,
    pendingFiles,
    failedLoads,
    selectCollection,
    deselectCollection,
    toggleCollectionExpand,
    getCollectionSelectionState,
  } = useSelectionStore();

  const { data: fetchedEntity, isLoading: isEntityLoading } = useEntity(collection ? undefined : collectionId);

  const entity = collection ?? fetchedEntity;
  const collectionName = entity?.name ?? collectionId;
  const collectionDescription = entity?.description;

  const selectionState = getCollectionSelectionState(collectionId);
  const isExpanded = expandedCollections.has(collectionId);
  const isPending = pendingMembers.has(collectionId) || pendingFiles.has(collectionId);
  const hasFailed = failedLoads.has(collectionId);

  const handleCheckboxChange = () => {
    if (selectionState === 'none') {
      selectCollection(collectionId);
    } else {
      deselectCollection(collectionId);
    }
  };

  const handleExpandClick = () => {
    toggleCollectionExpand(collectionId);
  };

  return (
    <div className="border rounded-lg">
      <div className="flex select-none items-center gap-3 p-3 hover:bg-muted/50">
        <Checkbox
          checked={selectionState === 'full'}
          indeterminate={selectionState === 'partial'}
          onCheckedChange={handleCheckboxChange}
          onClick={(e) => onCheckboxClick?.(collectionId, e, selectionState === 'none')}
          aria-label={`Select ${collectionName}`}
        />

        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleExpandClick} aria-label={isExpanded ? 'Collapse' : 'Expand'}>
          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </Button>

        <div className="flex-1 min-w-0">
          <div className="font-medium truncate flex items-center gap-2">
            {isEntityLoading ? <LoadingSpinner size="sm" /> : collectionName}
            <EntityBadge kind="collection" />
            {isPending &&
              (hasFailed ? (
                <span className="text-xs text-destructive">Couldn't load</span>
              ) : (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ))}
          </div>
          <div className="italic">{collectionId}</div>
          {collectionDescription && <div className="text-sm text-muted-foreground truncate">{collectionDescription}</div>}
        </div>
      </div>

      {isExpanded && (
        <div className="pl-12 pr-3 pb-3">
          <CollectionContents collectionId={collectionId} ancestorIds={ancestorIds} />
        </div>
      )}
    </div>
  );
};

type CollectionContentsProps = {
  collectionId: string;
  ancestorIds: string[];
};

const CollectionContents = ({ collectionId, ancestorIds }: CollectionContentsProps) => {
  const { data, isLoading, error } = useCollectionMembers(collectionId);
  const { data: files, isLoading: areFilesLoading, error: filesError } = useQuery(filesQueryOptions(collectionId));
  const { selectCollection, deselectCollection, selectItem, deselectItem } = useSelectionStore();
  const [sort, setSort] = useState<ItemSortKey>(DEFAULT_ITEM_SORT);

  const path = useMemo(() => [...ancestorIds, collectionId], [ancestorIds, collectionId]);
  const { subCollections, items } = useMemo(() => {
    const sorted = sortItems(data ?? [], sort);

    return {
      subCollections: sorted.filter((member) => isCollection(member) && !path.includes(member.id)),
      items: sorted.filter((member) => !isCollection(member)),
    };
  }, [data, sort, path]);

  const handleCollectionClick = useRangeSelect(
    useMemo(() => subCollections.map(({ id }) => id), [subCollections]),
    useCallback(
      (ids: string[], shouldSelect: boolean) => ids.forEach(shouldSelect ? selectCollection : deselectCollection),
      [selectCollection, deselectCollection],
    ),
  );
  const handleItemClick = useRangeSelect(
    useMemo(() => items.map(({ id }) => id), [items]),
    useCallback((ids: string[], shouldSelect: boolean) => ids.forEach(shouldSelect ? selectItem : deselectItem), [selectItem, deselectItem]),
  );

  const memberCount = subCollections.length + items.length;

  if (isLoading || (memberCount === 0 && areFilesLoading)) {
    return (
      <div className="flex items-center justify-center py-4">
        <LoadingSpinner size="sm" />
        <span className="ml-2 text-sm text-muted-foreground">Loading items...</span>
      </div>
    );
  }

  const hasFiles = !!files?.length;

  if (!error && !filesError && memberCount === 0 && !hasFiles) {
    return <div className="py-4 text-sm text-muted-foreground">No items found in this collection.</div>;
  }

  const counts = [
    ...(subCollections.length > 0 ? [plural(subCollections.length, 'sub-collection')] : []),
    ...(items.length > 0 ? [plural(items.length, 'item')] : []),
  ];

  return (
    <div className="space-y-2">
      {error && <div className="py-4 text-sm text-destructive">Error loading items: {error.message}</div>}
      {memberCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-sm text-muted-foreground">{counts.join(', ')}</span>
          {memberCount > 1 && <SortPicker value={sort} options={ITEM_SORT_OPTIONS} onChange={setSort} />}
        </div>
      )}
      {subCollections.map((subCollection) => (
        <CollectionItem
          key={subCollection.id}
          collectionId={subCollection.id}
          collection={subCollection}
          onCheckboxClick={handleCollectionClick}
          ancestorIds={path}
        />
      ))}
      {items.map((item) => (
        <ItemRow key={item.id} item={item} onCheckboxClick={handleItemClick} />
      ))}
      {hasFiles && <FileList parentId={collectionId} />}
      {filesError && !hasFiles && <div className="py-3 text-xs text-destructive">Error loading files: {filesError.message}</div>}
    </div>
  );
};
