import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';

import { SortPicker } from '#/components/common/SortPicker.tsx';
import { Button } from '#/components/ui/button.tsx';
import { RELEVANCE, type SortState } from '#/lib/searchModel.ts';
import type { SortOption } from '#/lib/sort.ts';

type SearchSortControlProps = {
  value: SortState;
  options: SortOption<string>[];
  onChange: (value: SortState) => void;
};

export const SearchSortControl = ({ value, options, onChange }: SearchSortControlProps) => {
  if (options.length <= 1) {
    return null;
  }

  const ascending = value.order === 'asc';
  const label = ascending ? 'Ascending' : 'Descending';

  return (
    <div className="flex items-center gap-1">
      <SortPicker value={value.sort} options={options} onChange={(sort) => onChange({ ...value, sort })} />
      {value.sort !== RELEVANCE && (
        <Button
          variant="outline"
          size="icon"
          aria-label={`${label}; switch to ${ascending ? 'descending' : 'ascending'}`}
          title={label}
          onClick={() => onChange({ ...value, order: ascending ? 'desc' : 'asc' })}
        >
          {ascending ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
        </Button>
      )}
    </div>
  );
};
