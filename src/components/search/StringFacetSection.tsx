import { Loader2, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { Input } from '#/components/ui/input.tsx';
import type { SearchInput } from '#/hooks/queries.ts';
import { useFacetShowMore } from '#/hooks/useFacetShowMore.ts';
import { facetValueDisplay, type ShowMoreBaseRequest, showMoreButton } from '#/lib/searchModel.ts';
import type { Facets, FacetValue } from '#/shared/types/search.ts';

import { FacetSection } from './FacetSection.tsx';

const INITIAL_VISIBLE = 5;

type StringFacetSectionProps = {
  facetKey: string;
  label: string;
  values: FacetValue[];
  knownValues: FacetValue[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  onValuesLoaded: (values: Facets) => void;
  request: ShowMoreBaseRequest;
  fullListRequest?: SearchInput | undefined;
};

export const StringFacetSection = ({
  facetKey,
  label,
  values,
  knownValues,
  selectedValues,
  onToggle,
  onValuesLoaded,
  request,
  fullListRequest,
}: StringFacetSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  // 'loaded' reveals every loaded value; 'all' also loads the rest from the archive.
  const [showing, setShowing] = useState<'some' | 'loaded' | 'all'>('some');
  const [searchText, setSearchText] = useState('');

  const requestKey = JSON.stringify(request);
  const [shownRequestKey, setShownRequestKey] = useState(requestKey);
  if (requestKey !== shownRequestKey) {
    setShownRequestKey(requestKey);
    setShowing('some');
  }

  const isSearching = searchText.length > 0;
  const fullList = useFacetShowMore(fullListRequest, facetKey, isExpanded && (showing === 'all' || isSearching));
  const canLoadMore = fullListRequest !== undefined && fullList.isPending;
  const isLoadingAll = canLoadMore && fullList.isFetching;

  useEffect(() => {
    if (fullList.data) {
      onValuesLoaded({ [facetKey]: fullList.data });
    }
  }, [fullList.data, facetKey, onValuesLoaded]);

  const sortedValues = useMemo(
    () => facetValueDisplay(fullList.data ?? values, selectedValues, knownValues),
    [fullList.data, values, selectedValues, knownValues],
  );

  const filteredValues = useMemo(() => {
    if (!isSearching) {
      return sortedValues;
    }

    const needle = searchText.toLowerCase();

    return sortedValues.filter((value) => value.searchText.includes(needle));
  }, [sortedValues, searchText, isSearching]);

  const isShowingAll = showing !== 'some';
  const visibleValues = isSearching || isShowingAll ? filteredValues : filteredValues.slice(0, INITIAL_VISIBLE);

  const showMore = showMoreButton({ loaded: sortedValues.length, initialVisible: INITIAL_VISIBLE, isShowingAll, canLoadMore });
  const buttonProps = (() => {
    switch (showMore?.action) {
      case 'reveal':
        return { text: `Show ${showMore.hidden} more`, onClick: () => setShowing('loaded') };
      case 'load':
        return { text: 'Show more', onClick: () => setShowing('all') };
      case 'fewer':
        return { text: 'Show fewer', onClick: () => setShowing('some') };
      default:
        return undefined;
    }
  })();

  return (
    <FacetSection label={label} isExpanded={isExpanded} onExpandedChange={setIsExpanded}>
      {(sortedValues.length > INITIAL_VISIBLE || fullListRequest !== undefined || isSearching) && (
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

      <div className="max-h-96 space-y-1.5 overflow-y-auto">
        {visibleValues.map((value) => {
          const id = `facet-${label}-${value.name}`;

          return (
            <label key={value.name} htmlFor={id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50">
              <Checkbox id={id} checked={selectedValues.includes(value.name)} onCheckedChange={() => onToggle(value.name)} />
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

      {fullList.isError && (
        <p className="px-1 text-xs text-destructive">
          Couldn't load all values.{' '}
          <button type="button" className="underline hover:text-foreground" onClick={() => void fullList.refetch()}>
            Retry
          </button>
        </p>
      )}

      {!isSearching && !isLoadingAll && buttonProps && (
        <button type="button" className="px-1 text-xs text-muted-foreground hover:text-foreground" onClick={buttonProps.onClick}>
          {buttonProps.text}
        </button>
      )}

      {isSearching && !isLoadingAll && filteredValues.length === 0 && <p className="px-1 text-xs text-muted-foreground">No matches</p>}
    </FacetSection>
  );
};
