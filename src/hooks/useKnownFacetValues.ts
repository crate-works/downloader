import { useCallback, useEffect, useMemo, useState } from 'react';
import { rememberFacetValues } from '#/lib/searchModel.ts';
import type { Facets } from '#/shared/types/search.ts';

export const useKnownFacetValues = (current: Facets | undefined) => {
  const [remembered, setRemembered] = useState<Facets>({});

  const remember = useCallback((seen: Facets) => setRemembered((prev) => rememberFacetValues(prev, seen)), []);

  useEffect(() => {
    remember(current ?? {});
  }, [current, remember]);

  const known = useMemo(() => rememberFacetValues(remembered, current), [remembered, current]);

  return { known, remember };
};
