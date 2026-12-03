import { useEffect, useMemo, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { type DeclaredFacet, type ShowMoreBaseRequest, showMoreRequest, toggleValue } from '#/lib/searchModel.ts';
import { cn } from '#/lib/utils.ts';
import type { FacetFilters, Facets, FacetValue } from '#/shared/types/search.ts';

import { DateFacetSection } from './DateFacetSection.tsx';
import { StringFacetSection } from './StringFacetSection.tsx';

const NO_SELECTION: string[] = [];
const NO_VALUES: FacetValue[] = [];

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
  facetValues?: Facets | undefined;
  knownValues: Facets;
  filters: FacetFilters;
  isFetching: boolean;
  onFiltersChange: (filters: FacetFilters) => void;
  onValuesLoaded: (values: Facets) => void;
  request: ShowMoreBaseRequest;
  incompleteFacets?: string[] | undefined;
};

export const FacetPanel = ({
  facets,
  facetValues,
  knownValues,
  filters,
  isFetching,
  onFiltersChange,
  onValuesLoaded,
  request,
  incompleteFacets,
}: FacetPanelProps) => {
  const [pendingFilters, setPendingFilters] = useState<FacetFilters>(filters);

  // Sync pending state when the applied filters change externally
  // (e.g. badge removal, navigation)
  useEffect(() => {
    setPendingFilters(filters);
  }, [filters]);

  const hasActiveFilters = Object.values(filters).some((values) => values.length > 0);
  const hasPendingChanges = useMemo(() => !filtersEqual(pendingFilters, filters), [pendingFilters, filters]);

  const updateValues = (key: string, update: (values: string[]) => string[]) => {
    setPendingFilters((prev) => {
      const values = update(prev[key] ?? NO_SELECTION);
      const next = { ...prev, [key]: values };

      if (values.length === 0) {
        delete next[key];
      }

      return next;
    });
  };

  const handleToggle = (key: string, value: string) => updateValues(key, (values) => toggleValue(values, value));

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

  const visibleFacets = facets.filter(({ key }) => (facetValues?.[key]?.length ?? 0) > 0 || (filters[key]?.length ?? 0) > 0);

  if (!facetValues && !hasActiveFilters) {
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

      {visibleFacets.map((facet) => {
        const values = facetValues?.[facet.key] ?? NO_VALUES;
        const selected = pendingFilters[facet.key] ?? NO_SELECTION;

        return facet.type === 'date' ? (
          <DateFacetSection
            key={facet.key}
            label={facet.label}
            values={values}
            selectedYears={selected}
            onChange={(update) => updateValues(facet.key, update)}
          />
        ) : (
          <StringFacetSection
            key={facet.key}
            facetKey={facet.key}
            label={facet.label}
            values={values}
            knownValues={knownValues[facet.key] ?? NO_VALUES}
            selectedValues={selected}
            onToggle={(value) => handleToggle(facet.key, value)}
            onValuesLoaded={onValuesLoaded}
            request={request}
            fullListRequest={showMoreRequest(facet, incompleteFacets, request)}
          />
        );
      })}

      {applyResetButtons}
    </div>
  );
};
