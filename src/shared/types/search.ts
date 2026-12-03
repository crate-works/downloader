import type { EntityRef } from './file.ts';

export type FacetBucket = { name: string; count: number; label?: string | undefined };

export type Facets = Record<string, FacetBucket[]>;

export type FacetFilters = Record<string, string[]>;

export type DateRange = { gte?: string | undefined; lte?: string | undefined };

export type RequestFilters = Record<string, string[] | DateRange[]>;

export const SORT_ORDERS = ['asc', 'desc'] as const;

export type SortOrder = (typeof SORT_ORDERS)[number];

export type SearchRequest = {
  searchType: 'basic' | 'advanced';
  query: string;
  filters?: RequestFilters | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
  sort?: string | undefined;
  order?: SortOrder | undefined;
  facetSize?: Record<string, number> | undefined;
};

export type SearchEntity = {
  id: string;
  name: string;
  description?: string;
  entityType: string;
  memberOf?: EntityRef;
  rootCollection?: string;
  access: { metadata: boolean; content: boolean };
  searchExtra: { score: number; highlight: Record<string, string[]> };
};

export type SearchResponse = {
  total: number;
  searchTime: number;
  entities: SearchEntity[];
  facets?: Facets | undefined;
  incompleteFacets?: string[] | undefined;
};
