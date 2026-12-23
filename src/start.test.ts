import { describe, expect, it } from 'vitest';
import { startInstance } from './start.ts';

const send = async (headers: Record<string, string>, handlerType = 'serverFn') => {
  const { requestMiddleware = [] } = await startInstance.getOptions();
  const request = new Request('http://app.example.com/_serverFn/abc', { method: 'POST', headers });
  const csrf = requestMiddleware.at(-1) as unknown as { options: { server: (ctx: unknown) => unknown } };
  const result = await csrf.options.server({ request, handlerType, next: () => 'handled' });

  return result instanceof Response ? result.status : result;
};

describe('cross-site check on server functions', () => {
  it.each([
    ['same-origin', { 'Sec-Fetch-Site': 'same-origin' }],
    ['older browser behind a TLS proxy', { Origin: 'https://app.example.com' }],
    ['older browser behind a proxy that changes the host', { Origin: 'http://localhost:7000' }],
    ['older browser sending only a referrer', { Referer: 'https://app.example.com/browser?q=a' }],
  ])('allows a request: %s', async (_name, headers) => {
    expect(await send(headers)).toBe('handled');
  });

  it.each([
    ['cross-site', { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://app.example.com' }],
    ['sibling subdomain', { 'Sec-Fetch-Site': 'same-site' }],
    ['older browser on another site', { Origin: 'https://evil.example.net' }],
    ['opaque origin', { Origin: 'null' }],
    ['referrer on another site', { Referer: 'https://evil.example.net/' }],
    ['no origin information', {}],
  ])('blocks a request: %s', async (_name, headers) => {
    expect(await send(headers)).toBe(403);
  });

  it('leaves pages and sign-in routes alone', async () => {
    expect(await send({ 'Sec-Fetch-Site': 'cross-site' }, 'router')).toBe('handled');
  });
});
