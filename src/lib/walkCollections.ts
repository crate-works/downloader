import { type Entity, isCollection } from '#/shared/types/entity.ts';

type WalkResult = { collectionIds: Set<string>; itemIds: Set<string>; capped: boolean };

export const walkCollections = async (
  rootIds: string[],
  loadMembers: (collectionId: string) => Promise<Entity[]>,
  maxEntities: number,
): Promise<WalkResult> => {
  const collectionIds = new Set(rootIds);
  const itemIds = new Set<string>();
  let level = [...collectionIds];
  let capped = false;

  while (level.length > 0) {
    const next: string[] = [];

    for (const members of await Promise.all(level.map(loadMembers))) {
      for (const member of members) {
        if (!isCollection(member)) {
          itemIds.add(member.id);
        } else if (!collectionIds.has(member.id)) {
          collectionIds.add(member.id);
          next.push(member.id);
        }
      }
    }

    if (next.length > 0 && collectionIds.size + itemIds.size >= maxEntities) {
      capped = true;
      break;
    }

    level = next;
  }

  return { collectionIds, itemIds, capped };
};
