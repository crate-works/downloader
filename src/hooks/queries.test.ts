import { environmentManager, QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { getAuthStatus } from '#/server/functions/auth.ts';
import { authStatusQueryOptions } from './queries.ts';

vi.mock('#/server/functions/auth.ts', () => ({ getAuthStatus: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
});

it('notices within a minute that the sign-in has ended', async () => {
  environmentManager.setIsServer(() => false);
  vi.useFakeTimers();
  vi.mocked(getAuthStatus).mockResolvedValue({ authenticated: true, user: { sub: 'alice' }, loginRequired: false });
  const observer = new QueryObserver(new QueryClient(), authStatusQueryOptions);
  const unsubscribe = observer.subscribe(() => {});
  await vi.advanceTimersByTimeAsync(1000);
  expect(observer.getCurrentResult().data?.authenticated).toBe(true);

  vi.mocked(getAuthStatus).mockResolvedValue({ authenticated: false, loginRequired: false });
  await vi.advanceTimersByTimeAsync(60 * 1000);
  expect(observer.getCurrentResult().data?.authenticated).toBe(false);

  unsubscribe();
});
