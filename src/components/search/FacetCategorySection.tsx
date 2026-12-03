import { ChevronDown, ChevronRight, Loader2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { Input } from '#/components/ui/input.tsx';
import { type SearchInput, useFacetShowMore } from '#/hooks/useFacetShowMore.ts';
import { facetValueDisplay } from '#/lib/searchModel.ts';
import type { FacetBucket } from '#/shared/types/search.ts';

const INITIAL_VISIBLE = 5;

type FacetCategorySectionProps = {
  facetKey: string;
  label: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  showMoreRequest?: SearchInput | undefined;
};

export const FacetCategorySection = ({ facetKey, label, buckets, selectedValues, onToggle, showMoreRequest }: FacetCategorySectionProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [wantsAll, setWantsAll] = useState(false);

  const fullList = useFacetShowMore(showMoreRequest, wantsAll);
  const loadedBuckets = showMoreRequest ? fullList.data?.facets?.[facetKey] : undefined;
  const canLoadMore = showMoreRequest !== undefined && loadedBuckets === undefined;

  const sortedValues = useMemo(() => facetValueDisplay(loadedBuckets ?? buckets, selectedValues), [loadedBuckets, buckets, selectedValues]);

  const hasSearch = sortedValues.length > INITIAL_VISIBLE;
  const isSearching = searchText.length > 0;
  const isLoadingAll = canLoadMore && fullList.isFetching;

  const filteredValues = useMemo(() => {
    if (!isSearching) {
      return sortedValues;
    }

    const needle = searchText.toLowerCase();

    return sortedValues.filter((value) => value.text.toLowerCase().includes(needle));
  }, [sortedValues, searchText, isSearching]);

  const visibleValues = isSearching || isShowingAll ? filteredValues : filteredValues.slice(0, INITIAL_VISIBLE);
  const hiddenCount = filteredValues.length - INITIAL_VISIBLE;

  const loadAll = () => {
    setIsShowingAll(true);
    if (wantsAll) {
      void fullList.refetch();
    } else {
      setWantsAll(true);
    }
  };

  const showMoreButton = (() => {
    if (!isShowingAll && hiddenCount > 0) {
      return { text: `Show ${hiddenCount} more`, onClick: () => setIsShowingAll(true) };
    }
    if (canLoadMore) {
      return { text: 'Show more', onClick: loadAll };
    }
    if (hiddenCount > 0) {
      return { text: 'Show fewer', onClick: () => setIsShowingAll(false) };
    }
    return undefined;
  })();

  const handleSearchChange = (text: string) => {
    setSearchText(text);
    if (text && canLoadMore) {
      setWantsAll(true);
    }
  };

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
                onChange={(e) => handleSearchChange(e.target.value)}
                className="h-7 pl-7 text-xs"
              />
            </div>
          )}

          <div className="max-h-96 space-y-1.5 overflow-y-auto">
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
          </div>

          {isLoadingAll && (
            <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              Loading all values...
            </p>
          )}

          {fullList.isError && <p className="px-1 text-xs text-destructive">Couldn't load all values</p>}

          {!isSearching && !isLoadingAll && showMoreButton && (
            <button type="button" className="px-1 text-xs text-muted-foreground hover:text-foreground" onClick={showMoreButton.onClick}>
              {showMoreButton.text}
            </button>
          )}

          {isSearching && !isLoadingAll && filteredValues.length === 0 && <p className="px-1 text-xs text-muted-foreground">No matches</p>}
        </div>
      )}
    </div>
  );
};
