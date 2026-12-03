import { X } from 'lucide-react';

import { type DeclaredFacet, facetValueText } from '#/lib/searchModel.ts';
import type { FacetFilters, Facets } from '#/shared/types/search.ts';

type ActiveFilterBadgesProps = {
  facets: DeclaredFacet[];
  knownValues?: Facets | undefined;
  filters: FacetFilters;
  onFiltersChange: (filters: FacetFilters) => void;
};

export const ActiveFilterBadges = ({ facets, knownValues, filters, onFiltersChange }: ActiveFilterBadgesProps) => {
  const entries = facets.flatMap(({ key, label }) => (filters[key] ?? []).map((value) => ({ key, value, label })));

  if (entries.length === 0) {
    return null;
  }

  const handleRemove = (key: string, value: string) => {
    const current = filters[key] ?? [];
    const updated = current.filter((v) => v !== value);
    const newFilters = { ...filters };

    if (updated.length === 0) {
      delete newFilters[key];
    } else {
      newFilters[key] = updated;
    }

    onFiltersChange(newFilters);
  };

  const handleClearAll = () => {
    onFiltersChange({});
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {entries.map(({ key, value, label }) => (
        <span key={`${key}:${value}`} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
          {label}: {facetValueText(knownValues?.[key], value)}
          <button type="button" className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20" onClick={() => handleRemove(key, value)}>
            <X className="size-3" />
          </button>
        </span>
      ))}

      <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={handleClearAll}>
        Clear all
      </button>
    </div>
  );
};
