import { RemovableBadge } from '#/components/common/RemovableBadge.tsx';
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
        <RemovableBadge key={`${key}:${value}`} onRemove={() => handleRemove(key, value)} removeLabel={`Remove ${label} filter`}>
          {label}: {facetValueText(knownValues?.[key], value)}
        </RemovableBadge>
      ))}

      <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={handleClearAll}>
        Clear all
      </button>
    </div>
  );
};
