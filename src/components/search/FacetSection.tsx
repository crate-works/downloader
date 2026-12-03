import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

type FacetSectionProps = {
  label: string;
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
  children: ReactNode;
};

export const FacetSection = ({ label, isExpanded, onExpandedChange, children }: FacetSectionProps) => (
  <div className="border-b border-border pb-3">
    <button
      type="button"
      className="flex w-full items-center justify-between py-2 text-sm font-medium hover:text-foreground/80"
      onClick={() => onExpandedChange(!isExpanded)}
    >
      {label}
      {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
    </button>

    {isExpanded && <div className="space-y-1.5 pt-1">{children}</div>}
  </div>
);
