import { describe, expect, it } from 'vitest';
import { startInstance } from './start.ts';

const send = async (site: string, handlerType = 'serverFn') => {
  const { requestMiddleware = [] } = await startInstance.getOptions();
  const request = new Request('http://app.example.com/_serverFn/abc', { method: 'POST', headers: { 'Sec-Fetch-Site': site } });
  const csrf = requestMiddleware.at(-1) as unknown as { options: { server: (ctx: unknown) => unknown } };
  const result = await csrf.options.server({ request, handlerType, next: () => 'handled' });

  return result instanceof Response ? result.status : result;
};

describe('cross-site check on server functions', () => {
  it('allows calls from our own pages', async () => {
    expect(await send('same-origin')).toBe('handled');
  });

  it.each(['cross-site', 'same-site'])('blocks %s calls', async (site) => {
    expect(await send(site)).toBe(403);
  });

  it('leaves pages and sign-in routes alone', async () => {
    expect(await send('cross-site', 'router')).toBe('handled');
  });
});
