import { useEffect, useMemo, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { type DeclaredFacet, showMoreRequest, toggleValue } from '#/lib/searchModel.ts';
import { cn } from '#/lib/utils.ts';
import type { FacetBucket, FacetFilters, Facets, SearchRequest } from '#/shared/types/search.ts';

import { DateFacetSection } from './DateFacetSection.tsx';
import { FacetCategorySection } from './FacetCategorySection.tsx';

const EMPTY: string[] = [];
const NO_BUCKETS: FacetBucket[] = [];

const filtersEqual = (a: FacetFilters, b: FacetFilters): boolean => {
  const aKeys = Object.keys(a).filter((k) => (a[k]?.length ?? 0) > 0);
  const bKeys = Object.keys(b).filter((k) => (b[k]?.length ?? 0) > 0);

  if (aKeys.length !== bKeys.length) {
    return false;
  }

  return aKeys.every((key) => {
    const aVals = a[key] ?? [];
    const bVals = b[key] ?? [];
    if (aVals.length !== bVals.length) {
      return false;
    }

    return aVals.every((v) => bVals.includes(v));
  });
};

type FacetPanelProps = {
  facets: DeclaredFacet[];
  buckets?: Facets | undefined;
  filters: FacetFilters;
  isFetching: boolean;
  onFiltersChange: (filters: FacetFilters) => void;
  request: Pick<SearchRequest, 'query' | 'filters'>;
  incompleteFacets?: string[] | undefined;
};

export const FacetPanel = ({ facets, buckets, filters, isFetching, onFiltersChange, request, incompleteFacets }: FacetPanelProps) => {
  const [pendingFilters, setPendingFilters] = useState<FacetFilters>(filters);

  // Sync pending state when the applied filters change externally
  // (e.g. badge removal, navigation)
  useEffect(() => {
    setPendingFilters(filters);
  }, [filters]);

  const hasActiveFilters = Object.values(filters).some((values) => values.length > 0);
  const hasPendingChanges = useMemo(() => !filtersEqual(pendingFilters, filters), [pendingFilters, filters]);

  const setValues = (key: string, values: string[]) => {
    setPendingFilters((prev) => {
      const next = { ...prev, [key]: values };

      if (values.length === 0) {
        delete next[key];
      }

      return next;
    });
  };

  const handleToggle = (key: string, value: string) => setValues(key, toggleValue(pendingFilters[key] ?? EMPTY, value));

  const handleApply = () => {
    onFiltersChange(pendingFilters);
  };

  const handleReset = () => {
    setPendingFilters(filters);
  };

  const handleClearAll = () => {
    setPendingFilters({});
    onFiltersChange({});
  };

  const visibleFacets = facets.filter(({ key }) => (buckets?.[key]?.length ?? 0) > 0 || (filters[key]?.length ?? 0) > 0);

  if (!buckets && !hasActiveFilters) {
    return null;
  }

  const applyResetButtons = hasPendingChanges && (
    <div className="flex gap-2 pt-2">
      <Button size="sm" className="flex-1" onClick={handleApply}>
        Apply
      </Button>
      <Button size="sm" variant="outline" className="flex-1" onClick={handleReset}>
        Reset
      </Button>
    </div>
  );

  return (
    <div className={cn('space-y-1', isFetching && 'opacity-60 transition-opacity')}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Filters</h2>
        {hasActiveFilters && (
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={handleClearAll}>
            Clear all
          </button>
        )}
      </div>

      {applyResetButtons}

      {visibleFacets.map((facet) =>
        facet.type === 'date' ? (
          <DateFacetSection
            key={facet.key}
            label={facet.label}
            buckets={buckets?.[facet.key] ?? NO_BUCKETS}
            selectedYears={pendingFilters[facet.key] ?? EMPTY}
            onChange={(years) => setValues(facet.key, years)}
          />
        ) : (
          <FacetCategorySection
            key={facet.key}
            facetKey={facet.key}
            label={facet.label}
            buckets={buckets?.[facet.key] ?? NO_BUCKETS}
            selectedValues={pendingFilters[facet.key] ?? EMPTY}
            onToggle={(value) => handleToggle(facet.key, value)}
            showMoreRequest={showMoreRequest(facet, incompleteFacets, request)}
          />
        ),
      )}

      {applyResetButtons}
    </div>
  );
};
