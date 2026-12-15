import { X } from 'lucide-react';
import type { ReactNode } from 'react';

type RemovableBadgeProps = {
  children: ReactNode;
  onRemove: () => void;
  removeLabel: string;
};

export const RemovableBadge = ({ children, onRemove, removeLabel }: RemovableBadgeProps) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
    {children}
    <button type="button" className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20" onClick={onRemove} aria-label={removeLabel}>
      <X className="size-3" />
    </button>
  </span>
);
