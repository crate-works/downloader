import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { type Decade, groupByDecade } from '#/lib/searchModel.ts';
import type { FacetBucket } from '#/shared/types/search.ts';

type DateFacetSectionProps = {
  label: string;
  buckets: FacetBucket[];
  selectedYears: string[];
  onToggle: (year: string) => void;
  onChange: (years: string[]) => void;
};

export const DateFacetSection = ({ label, buckets, selectedYears, onToggle, onChange }: DateFacetSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedDecades, setExpandedDecades] = useState<Set<string>>(new Set());

  const decades = useMemo(() => groupByDecade(buckets, selectedYears), [buckets, selectedYears]);

  const toggleExpansion = (decade: string) => {
    setExpandedDecades((prev) => {
      const next = new Set(prev);

      if (next.has(decade)) {
        next.delete(decade);
      } else {
        next.add(decade);
      }

      return next;
    });
  };

  const toggleDecade = (decade: Decade) => {
    const decadeYears = decade.years.map(({ name }) => name);

    if (decade.selection === 'all') {
      onChange(selectedYears.filter((year) => !decadeYears.includes(year)));

      return;
    }

    onChange([...selectedYears, ...decadeYears.filter((year) => !selectedYears.includes(year))]);
    setExpandedDecades((prev) => new Set(prev).add(decade.name));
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
          {decades.map((decade) => {
            const isDecadeExpanded = expandedDecades.has(decade.name);

            return (
              <div key={decade.name}>
                <div className="flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50">
                  <Checkbox
                    aria-label={decade.name}
                    checked={decade.selection === 'all'}
                    indeterminate={decade.selection === 'some'}
                    onCheckedChange={() => toggleDecade(decade)}
                  />
                  <button type="button" className="flex flex-1 items-center gap-1 text-left" onClick={() => toggleExpansion(decade.name)}>
                    {isDecadeExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                    {decade.name}
                  </button>
                  <span className="text-xs text-muted-foreground">{decade.count}</span>
                </div>

                {isDecadeExpanded &&
                  decade.years.map((year) => {
                    const id = `facet-${label}-${year.name}`;

                    return (
                      <label key={year.name} htmlFor={id} className="ml-6 flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50">
                        <Checkbox id={id} checked={selectedYears.includes(year.name)} onCheckedChange={() => onToggle(year.name)} />
                        <span className="flex-1">{year.name}</span>
                        <span className="text-xs text-muted-foreground">{year.count}</span>
                      </label>
                    );
                  })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
