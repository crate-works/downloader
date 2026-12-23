import { createServerFn } from '@tanstack/react-start';
import * as rocrate from '#/server/services/rocrate.ts';
import { asVisitor } from '#/server/services/visitor.ts';

export const getCapabilities = createServerFn({ method: 'GET' }).handler(() => asVisitor((token) => rocrate.getCapabilities(token)));
