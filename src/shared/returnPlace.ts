const DEFAULT_PLACE = '/browser';
const RETURN_PATHS = [DEFAULT_PLACE, '/export-status'];

// Browsers drop cookies over 4096 bytes, and several logins can be under way at once.
const MAX_LENGTH = 3000;

/** Turn a requested return place into a path that is always inside the app, and safe to keep in a cookie. */
export const returnPlace = (requested: string | null | undefined): string => {
  const [path = '', ...search] = (requested ?? '').split('?');

  if (!RETURN_PATHS.includes(path)) {
    return DEFAULT_PLACE;
  }

  const place = path + new URL(`?${search.join('?')}`, 'http://localhost').search.replaceAll(';', '%3B');

  return place.length > MAX_LENGTH ? DEFAULT_PLACE : place;
};
