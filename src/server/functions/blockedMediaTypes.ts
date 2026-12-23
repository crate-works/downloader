import { createServerFn } from '@tanstack/react-start';
import { config } from '#/server/services/config.ts';

export const getBlockedMediaTypes = createServerFn({ method: 'GET' }).handler(() => config.BLOCKED_MEDIA_TYPES);
