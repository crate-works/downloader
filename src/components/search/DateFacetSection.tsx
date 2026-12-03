import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Checkbox } from '#/components/ui/checkbox.tsx';
import { type Decade, groupByDecade, toggleDecade, toggleValue } from '#/lib/searchModel.ts';
import type { FacetValue } from '#/shared/types/search.ts';

import { FacetSection } from './FacetSection.tsx';

type DateFacetSectionProps = {
  label: string;
  values: FacetValue[];
  selectedYears: string[];
  onChange: (update: (years: string[]) => string[]) => void;
};

export const DateFacetSection = ({ label, values, selectedYears, onChange }: DateFacetSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedDecades, setExpandedDecades] = useState<Set<string>>(new Set());

  const decades = useMemo(() => groupByDecade(values, selectedYears), [values, selectedYears]);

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

  const handleDecadeToggle = (decade: Decade) => {
    onChange((years) => toggleDecade(years, decade));

    if (decade.selection !== 'all') {
      setExpandedDecades((prev) => new Set(prev).add(decade.name));
    }
  };

  return (
    <FacetSection label={label} isExpanded={isExpanded} onExpandedChange={setIsExpanded}>
      {decades.map((decade) => {
        const isDecadeExpanded = expandedDecades.has(decade.name);

        return (
          <div key={decade.name}>
            <div className="flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/50">
              <Checkbox
                aria-label={decade.name}
                checked={decade.selection === 'all'}
                indeterminate={decade.selection === 'some'}
                onCheckedChange={() => handleDecadeToggle(decade)}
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
                    <Checkbox id={id} checked={selectedYears.includes(year.name)} onCheckedChange={() => onChange((years) => toggleValue(years, year.name))} />
                    <span className="flex-1">{year.name}</span>
                    <span className="text-xs text-muted-foreground">{year.count}</span>
                  </label>
                );
              })}
          </div>
        );
      })}
    </FacetSection>
  );
};
