import { sentryGlobalFunctionMiddleware, sentryGlobalRequestMiddleware } from '@sentry/tanstackstart-react';
import { createCsrfMiddleware, createServerOnlyFn, createStart } from '@tanstack/react-start';
import { config } from '#/server/services/config.ts';

const publicHost = createServerOnlyFn(() => new URL(config.OIDC_REDIRECT_URI).host);

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
  // Browsers without Sec-Fetch-Site: compare hosts only, as a proxy can change the request URL's scheme and host.
  origin: (origin, ctx) => [new URL(ctx.request.url).host, publicHost()].includes(URL.parse(origin)?.host ?? ''),
});

export const startInstance = createStart(() => ({
  requestMiddleware: [sentryGlobalRequestMiddleware, csrfMiddleware],
  functionMiddleware: [sentryGlobalFunctionMiddleware],
}));
