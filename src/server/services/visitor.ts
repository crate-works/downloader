import { LOGIN_REQUIRED_ERROR } from '#/shared/constants.ts';
import { config } from './config.ts';
import { RoCrateApiError } from './rocrate.ts';
import { getSession } from './session.ts';

/** Call the archive's API as the current visitor, asking for a login when the setting or the API needs one. */
export const asVisitor = async <T>(request: (accessToken: string | undefined) => Promise<T>): Promise<T> => {
  const session = await getSession();

  if (!session && config.LOGIN_REQUIRED) {
    throw new Error(LOGIN_REQUIRED_ERROR);
  }

  try {
    return await request(session?.accessToken);
  } catch (error) {
    if (!session && error instanceof RoCrateApiError && error.status === 401) {
      throw new Error(LOGIN_REQUIRED_ERROR);
    }

    throw error;
  }
};
