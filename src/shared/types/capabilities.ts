export type Capabilities = {
  sorts: Record<string, { label?: string }>;
  search: {
    facets: Record<string, { label?: string }>;
    filters: Record<string, { type: string; label?: string }>;
    facetSize?: { default: number; max: number };
  };
};
