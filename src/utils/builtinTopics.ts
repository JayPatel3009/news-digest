import type { Topic } from '../domain/index';

/**
 * Built-in topics. Technology and AI start selected.
 * Ids stay stable so an account can remember which ones are on.
 */
export const BUILTIN_TOPICS: readonly Topic[] = [
  { id: 'tech', label: 'Technology', query: 'technology', isActive: true },
  { id: 'ai', label: 'AI', query: 'artificial intelligence', isActive: true },
  { id: 'finance', label: 'Finance', query: 'business finance economy', isActive: false },
  { id: 'science', label: 'Science', query: 'science discovery research', isActive: false },
  { id: 'health', label: 'Health', query: 'health medicine wellness', isActive: false },
  { id: 'space', label: 'Space', query: 'space exploration astronomy', isActive: false },
  { id: 'environment', label: 'Climate', query: 'climate change environment', isActive: false },
  { id: 'politics', label: 'Politics', query: 'world politics government', isActive: false },
  { id: 'culture', label: 'Culture', query: 'arts culture lifestyle', isActive: false },
  { id: 'design', label: 'Design', query: 'design architecture creativity', isActive: false },
];

/**
 * Built-in topics that are on for a first visit.
 *
 * @returns Topic ids, in catalogue order.
 */
export function defaultActiveBuiltinIds(): string[] {
  return BUILTIN_TOPICS.filter((topic) => topic.isActive).map((topic) => topic.id);
}

/**
 * Keeps ids that match the built-in catalogue. Unknown ids are dropped.
 * An empty list is kept, so a reader can leave every built-in topic off
 * when a custom topic is still selected.
 *
 * @param value - Parsed JSON.
 * @returns Known topic ids, without duplicates.
 */
export function sanitizeBuiltinIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const known = new Set(BUILTIN_TOPICS.map((topic) => topic.id));
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !known.has(item) || ids.includes(item)) {
      continue;
    }
    ids.push(item);
  }
  return ids;
}

/**
 * Applies a saved selection to the built-in topics, then appends custom topics.
 * If nothing is selected, the first built-in topic is turned on.
 *
 * @param customTopics - Topics this reader added.
 * @param activeBuiltinIds - Built-in topic ids that should be on.
 * @returns The full topic list for the briefing.
 */
export function topicsFromShelf(customTopics: Topic[], activeBuiltinIds: readonly string[]): Topic[] {
  const active = new Set(activeBuiltinIds);
  const topics: Topic[] = [
    ...BUILTIN_TOPICS.map((topic) => ({ ...topic, isActive: active.has(topic.id) })),
    ...customTopics,
  ];
  if (topics.some((topic) => topic.isActive)) {
    return topics;
  }
  return topics.map((topic, index) => (index === 0 ? { ...topic, isActive: true } : topic));
}
