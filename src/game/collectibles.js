import COLLECTIBLES from '../assets/collectibles.json';

export { COLLECTIBLES };

/** One prize for each finished visit, always in the same order. */
export function awardCollectible(collection) {
  const item = COLLECTIBLES[collection.nextIndex];
  if (item && !collection.unlockedIds.includes(item.id)) collection.unlockedIds.push(item.id);
  collection.nextIndex += 1;
  return collection;
}

/** The newest prize. When the shed is full, the engines come round again. */
export function latestPrize(collection) {
  const i = collection.nextIndex - 1;
  if (i < 0) return null;
  return COLLECTIBLES[i] || COLLECTIBLES[i % 6];
}
