import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type SearchInput, searchQueryOptions } from '#/hooks/queries.ts';

export const useSearch = (input: SearchInput) => useQuery({ ...searchQueryOptions(input), placeholderData: keepPreviousData });
