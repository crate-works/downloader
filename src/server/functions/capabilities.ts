import { createServerFn } from '@tanstack/react-start';
import * as rocrate from '#/server/services/rocrate.ts';

export const getCapabilities = createServerFn({ method: 'GET' }).handler(() => rocrate.getCapabilities());
