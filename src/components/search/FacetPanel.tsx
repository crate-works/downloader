import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '#/components/ui/button.tsx';
import type { SearchInput } from '#/hooks/useFacetShowMore.ts';
import type { DeclaredFacet } from '#/lib/searchModel.ts';
import { cn } from '#/lib/utils.ts';
import type { FacetFilters, Facets } from '#/shared/types/search.ts';

import { DateFacetSection } from './DateFacetSection.tsx';
import { FacetCategorySection } from './FacetCategorySection.tsx';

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
  showMoreRequestFor?: (facet: string) => SearchInput | undefined;
};

export const FacetPanel = ({ facets, buckets, filters, isFetching, onFiltersChange, showMoreRequestFor }: FacetPanelProps) => {
  const [pendingFilters, setPendingFilters] = useState<FacetFilters>(filters);

  // Sync pending state when the applied filters change externally
  // (e.g. badge removal, navigation)
  useEffect(() => {
    setPendingFilters(filters);
  }, [filters]);

  const hasActiveFilters = Object.values(filters).some((values) => values.length > 0);
  const hasPendingChanges = useMemo(() => !filtersEqual(pendingFilters, filters), [pendingFilters, filters]);

  const handleToggle = useCallback((key: string, value: string) => {
    setPendingFilters((prev) => {
      const current = prev[key] ?? [];
      const updated = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];

      const next = { ...prev, [key]: updated };

      if (updated.length === 0) {
        delete next[key];
      }

      return next;
    });
  }, []);

  const handleSetValues = useCallback((key: string, values: string[]) => {
    setPendingFilters((prev) => {
      const next = { ...prev, [key]: values };

      if (values.length === 0) {
        delete next[key];
      }

      return next;
    });
  }, []);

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

      {visibleFacets.map(({ key, label, type }) =>
        type === 'date' ? (
          <DateFacetSection
            key={key}
            label={label}
            buckets={buckets?.[key] ?? []}
            selectedYears={pendingFilters[key] ?? []}
            onToggle={(year) => handleToggle(key, year)}
            onChange={(years) => handleSetValues(key, years)}
          />
        ) : (
          <FacetCategorySection
            key={key}
            facetKey={key}
            label={label}
            buckets={buckets?.[key] ?? []}
            selectedValues={pendingFilters[key] ?? []}
            onToggle={(value) => handleToggle(key, value)}
            showMoreRequest={showMoreRequestFor?.(key)}
          />
        ),
      )}

      {applyResetButtons}
    </div>
  );
};
