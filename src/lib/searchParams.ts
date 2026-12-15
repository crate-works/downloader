import { defaultParseSearch, defaultStringifySearch } from '@tanstack/react-router';

// The router JSON-parses search values, which would turn an entity id like "1e3" into 1000.
const RAW_PARAMS = ['id'];

export const parseSearch = (searchStr: string): Record<string, unknown> => {
  const search: Record<string, unknown> = defaultParseSearch(searchStr);
  const raw = new URLSearchParams(searchStr);

  for (const key of RAW_PARAMS) {
    const value = raw.get(key);
    if (value !== null) {
      search[key] = value;
    }
  }

  return search;
};

export const stringifySearch = (search: Record<string, unknown>): string => {
  const rest = { ...search };
  const raw = new URLSearchParams();

  for (const key of RAW_PARAMS) {
    const value = rest[key];
    delete rest[key];
    if (typeof value === 'string') {
      raw.set(key, value);
    }
  }

  const parts = [defaultStringifySearch(rest).replace(/^\?/, ''), raw.toString()].filter(Boolean);

  return parts.length > 0 ? `?${parts.join('&')}` : '';
};
