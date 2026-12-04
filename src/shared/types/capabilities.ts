export type Capabilities = {
  search: {
    sorts: Record<string, { label?: string }>;
    facets: Record<string, { label?: string }>;
    filters: Record<string, { type: string; label?: string }>;
    facetSize?: { default: number; max: number };
  };
};
