import { describe, expect, it } from 'vitest';
import { parseSearch, stringifySearch } from './searchParams.ts';

describe('search params', () => {
  it.each(['1e3', '12345', '1.50', 'true', 'null', 'https://catalog.paradisec.org.au/repository/NT1', 'arcp://name,corpus/a b&c'])(
    'keeps the entity id %j exactly as written',
    (id) => {
      expect(parseSearch(`?id=${encodeURIComponent(id)}`)['id']).toBe(id);
      expect(parseSearch(stringifySearch({ id }))['id']).toBe(id);
    },
  );

  it('writes a digits-only id without quotes', () => {
    expect(stringifySearch({ id: '12345' })).toBe('?id=12345');
  });

  it('still parses other params as before', () => {
    expect(parseSearch('?id=1e3&page=2&q=%22hello%22')).toEqual({ id: '1e3', page: 2, q: 'hello' });
  });

  it('writes other params as before and leaves out an absent id', () => {
    expect(stringifySearch({ page: 1, q: 'hello', id: undefined })).toBe('?page=1&q=hello');
  });
});
