import { describe, expect, it, vi } from 'vitest';
import { ENTITY_TYPE, type Entity } from '#/shared/types/entity.ts';
import { walkCollections } from './walkCollections.ts';

const collection = (id: string): Entity => ({ id, name: id, entityType: ENTITY_TYPE.collection });
const object = (id: string): Entity => ({ id, name: id, entityType: ENTITY_TYPE.object });

const loader = (members: Record<string, Entity[]>) => vi.fn(async (id: string) => members[id] ?? []);

describe('walkCollections', () => {
  it('finds everything below the collections, each once', async () => {
    const load = loader({ top: [collection('sub'), object('a')], sub: [collection('deep'), object('b')], deep: [object('c'), object('a')] });
    const { collectionIds, itemIds, capped } = await walkCollections(['top', 'sub'], load, 100);

    expect([...collectionIds]).toEqual(['top', 'sub', 'deep']);
    expect([...itemIds].sort()).toEqual(['a', 'b', 'c']);
    expect(capped).toBe(false);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('stops when a collection is inside itself', async () => {
    const load = loader({ top: [collection('sub')], sub: [collection('top')] });

    expect([...(await walkCollections(['top'], load, 100)).collectionIds]).toEqual(['top', 'sub']);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('goes no deeper once it reaches the cap', async () => {
    const load = loader({ top: [collection('sub'), object('a'), object('b')], sub: [object('c')] });
    const result = await walkCollections(['top'], load, 3);

    expect(result.capped).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
