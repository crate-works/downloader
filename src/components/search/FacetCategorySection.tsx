import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { Input } from '#/components/ui/input.tsx';
import { facetValueDisplay } from '#/lib/searchModel.ts';
import type { FacetBucket } from '#/shared/types/search.ts';

const INITIAL_VISIBLE = 5;

type FacetCategorySectionProps = {
  label: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
};

export const FacetCategorySection = ({ label, buckets, selectedValues, onToggle }: FacetCategorySectionProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [searchText, setSearchText] = useState('');

  const sortedValues = useMemo(() => facetValueDisplay(buckets, selectedValues), [buckets, selectedValues]);

  const hasSearch = sortedValues.length > INITIAL_VISIBLE;
  const isSearching = searchText.length > 0;

  const filteredValues = useMemo(() => {
    if (!isSearching) {
      return sortedValues;
    }

    const needle = searchText.toLowerCase();

    return sortedValues.filter((value) => value.text.toLowerCase().includes(needle));
  }, [sortedValues, searchText, isSearching]);

  const visibleValues = isSearching || isShowingAll ? filteredValues : filteredValues.slice(0, INITIAL_VISIBLE);
  const hiddenCount = filteredValues.length - INITIAL_VISIBLE;

  return (
    <div className="border-b border-border pb-3">
      <button
        type="button"
        className="flex w-full items-center justify-between py-2 text-sm font-medium hover:text-foreground/80"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {label}
        {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
      </button>

      {isExpanded && (
        <div className="space-y-1.5 pt-1">
          {hasSearch && (
            <div className="relative mb-1">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={`Search ${label.toLowerCase()}...`}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="h-7 pl-7 text-xs"
              />
            </div>
          )}

          {visibleValues.map((value) => {
            const isChecked = selectedValues.includes(value.name);
            const id = `facet-${label}-${value.name}`;

            return (
              <label key={value.name} htmlFor={id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50">
                <Checkbox id={id} checked={isChecked} onCheckedChange={() => onToggle(value.name)} />
                <span className="flex-1 truncate">{value.text}</span>
                <span className="text-xs text-muted-foreground">{value.count}</span>
              </label>
            );
          })}

          {!isSearching && hiddenCount > 0 && (
            <button type="button" className="px-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setIsShowingAll(!isShowingAll)}>
              {isShowingAll ? 'Show fewer' : `Show ${hiddenCount} more`}
            </button>
          )}

          {isSearching && filteredValues.length === 0 && <p className="px-1 text-xs text-muted-foreground">No matches</p>}
        </div>
      )}
    </div>
  );
};
