import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { CollectionItem } from '#/components/browser/CollectionItem.tsx';
import { ItemRow } from '#/components/browser/ItemRow.tsx';
import { MimeTypeFilterBar } from '#/components/browser/MimeTypeFilterBar.tsx';
import { LoadingSpinner } from '#/components/common/LoadingSpinner.tsx';
import { LoginLink } from '#/components/common/LoginLink.tsx';
import { RemovableBadge } from '#/components/common/RemovableBadge.tsx';
import { linkedEntityQueryOptions } from '#/hooks/queries.ts';
import { usePagePrefetch } from '#/hooks/usePagePrefetch.ts';
import { type Entity, isCollection } from '#/shared/types/entity.ts';
import { useAuthStore } from '#/store/authStore.ts';
import { useSelectionStore } from '#/store/selectionStore.ts';

type LinkedEntityViewProps = {
  id: string;
  onShowAll: () => void;
};

export const LinkedEntityView = ({ id, onShowAll }: LinkedEntityViewProps) => {
  const { data: entity, isLoading, isError, error } = useQuery(linkedEntityQueryOptions(id));
  const { needsLogin } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
        <p className="font-medium">Failed to load</p>
        <p className="text-sm">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    );
  }

  if (!entity) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p className="text-lg font-medium">Couldn't find this collection or object</p>
        {needsLogin && (
          <p className="text-sm">
            Some are only shown to people who are signed in. <LoginLink className="text-primary hover:underline">Sign in to look again</LoginLink>
          </p>
        )}
        <Link to="/browser" className="text-sm text-primary hover:underline">
          Browse everything
        </Link>
      </div>
    );
  }

  return <LinkedEntity entity={entity} onShowAll={onShowAll} />;
};

const LinkedEntity = ({ entity, onShowAll }: { entity: Entity; onShowAll: () => void }) => {
  const { expandedCollections, expandedItems, setCollectionExpanded, setItemExpanded } = useSelectionStore();
  const prefetch = usePagePrefetch([entity]);
  const collection = isCollection(entity);

  const setExpanded = collection ? setCollectionExpanded : setItemExpanded;
  const wasExpanded = useRef((collection ? expandedCollections : expandedItems).has(entity.id));

  // Open the row on arrival, and close it on leaving unless it was already open.
  useEffect(() => {
    setExpanded(entity.id, true);

    return () => {
      if (!wasExpanded.current) {
        setExpanded(entity.id, false);
      }
    };
  }, [entity.id, setExpanded]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <RemovableBadge onRemove={onShowAll} removeLabel="Show the whole archive">
          Showing only {entity.name}
        </RemovableBadge>
      </div>

      <MimeTypeFilterBar prefetch={prefetch} />

      {collection ? <CollectionItem collectionId={entity.id} collection={entity} /> : <ItemRow item={entity} />}
    </div>
  );
};
