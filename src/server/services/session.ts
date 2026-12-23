import { createHash } from 'node:crypto';
import { getRequest } from '@tanstack/react-start/server';
import * as jose from 'jose';
import type { AuthUser } from '#/shared/types/auth.ts';
import { config } from './config.ts';
import { getCookieFromRequest } from './cookies.ts';

export const SESSION_COOKIE = 'downloader_session';

const ALGORITHM = 'HS256';
const secret = new TextEncoder().encode(config.SESSION_SECRET);

export type Session = { user: AuthUser; accessToken: string };

const fingerprint = (accessToken: string): string => createHash('sha256').update(accessToken).digest('base64url');

/** Sign who logged in and with which access token, so neither cookie can be made up. */
export const signSession = ({ user, accessToken }: Session, maxAge: number): Promise<string> =>
  new jose.SignJWT({ email: user.email, name: user.name, token: fingerprint(accessToken) })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(user.sub)
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAge)
    .sign(secret);

export const getSession = async (request: Request = getRequest()): Promise<Session | undefined> => {
  const accessToken = getCookieFromRequest(request, 'access_token');
  const signed = getCookieFromRequest(request, SESSION_COOKIE);

  if (!accessToken || !signed) {
    return undefined;
  }

  try {
    const { payload } = await jose.jwtVerify<{ email?: string; name?: string; token: string }>(signed, secret, { algorithms: [ALGORITHM] });

    if (!payload.sub || payload.token !== fingerprint(accessToken)) {
      return undefined;
    }

    return { user: { sub: payload.sub, email: payload.email, name: payload.name }, accessToken };
  } catch {
    return undefined;
  }
};
