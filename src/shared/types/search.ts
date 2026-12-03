import type { EntityRef } from './file.ts';

export type FacetBucket = { name: string; count: number; label?: string | undefined };

export type Facets = Record<string, FacetBucket[]>;

export type FacetFilters = Record<string, string[]>;

export type SearchRequest = {
  searchType: 'basic' | 'advanced';
  query: string;
  filters?: FacetFilters | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
  sort?: 'id' | 'name' | 'identifier' | 'originatedOn' | 'createdAt' | 'updatedAt' | undefined;
  order?: 'asc' | 'desc' | undefined;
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
};
