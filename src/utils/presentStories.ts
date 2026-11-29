import type { Article, DigestItem } from '../domain/index';

/** Stories kept from a single publisher on one page. */
export const MAX_STORIES_PER_SOURCE = 3;

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'being', 'could', 'first', 'other', 'should',
  'their', 'there', 'these', 'those', 'today', 'which', 'while', 'would', 'years',
]);

/**
 * Whether a story matches the on-page search box.
 *
 * @param item - Scored story.
 * @param search - Raw search text.
 * @returns True when the search is blank or the story contains it.
 */
export function storyMatchesSearch(item: DigestItem, search: string): boolean {
  return textMatches(search, [
    item.article.title,
    item.article.description ?? '',
    item.article.sourceName,
    item.aiReason,
  ]);
}

/**
 * Whether a saved article matches the on-page search box.
 *
 * @param article - Saved article.
 * @param search - Raw search text.
 * @returns True when the search is blank or the article contains it.
 */
export function articleMatchesSearch(article: Article, search: string): boolean {
  return textMatches(search, [article.title, article.description ?? '', article.sourceName]);
}

/**
 * Hides muted publishers and keeps at most three stories from each remaining one.
 *
 * @param items - Stories already in display order.
 * @param mutedSources - Publishers to omit.
 * @returns Stories that can be shown.
 */
export function applySourcePolicy(items: DigestItem[], mutedSources: string[]): DigestItem[] {
  const hidden = new Set(mutedSources.map((source) => source.toLowerCase()));
  const counts = new Map<string, number>();
  const visible: DigestItem[] = [];
  for (const item of items) {
    const source = item.article.sourceName.toLowerCase();
    if (hidden.has(source)) {
      continue;
    }
    const count = counts.get(source) ?? 0;
    if (count >= MAX_STORIES_PER_SOURCE) {
      continue;
    }
    counts.set(source, count + 1);
    visible.push(item);
  }
  return visible;
}

/**
 * Groups stories that share a meaningful word in the headline.
 * Stories with nothing in common stay in their own group, in the original order.
 *
 * @param items - Stories in display order.
 * @returns Groups of one or more stories.
 */
export function clusterStories(items: DigestItem[]): DigestItem[][] {
  const parent = items.map((_, index) => index);
  const find = (index: number): number => (parent[index] === index ? index : (parent[index] = find(parent[index])));
  const union = (left: number, right: number) => {
    const leftRoot = find(left);
    const rightRoot = find(right);
    if (leftRoot !== rightRoot) {
      parent[rightRoot] = leftRoot;
    }
  };

  const owners = new Map<string, number>();
  items.forEach((item, index) => {
    for (const token of titleTokens(item.article.title)) {
      const owner = owners.get(token);
      if (owner === undefined) {
        owners.set(token, index);
      } else {
        union(owner, index);
      }
    }
  });

  const groups = new Map<number, DigestItem[]>();
  items.forEach((item, index) => {
    const root = find(index);
    const group = groups.get(root);
    if (group) {
      group.push(item);
    } else {
      groups.set(root, [item]);
    }
  });

  const seen = new Set<number>();
  const ordered: DigestItem[][] = [];
  items.forEach((_, index) => {
    const root = find(index);
    if (seen.has(root)) {
      return;
    }
    seen.add(root);
    ordered.push(groups.get(root) ?? []);
  });
  return ordered;
}

/**
 * Searches, hides publishers, caps each publisher, then groups related headlines.
 *
 * @param items - Stories from the current digest.
 * @param options - Search text and hidden publishers.
 * @returns Groups ready to render.
 */
export function presentDigest(
  items: DigestItem[],
  options: {
    search: string;
    mutedSources: string[];
  },
): DigestItem[][] {
  const searched = items.filter((item) => storyMatchesSearch(item, options.search));
  return clusterStories(applySourcePolicy(searched, options.mutedSources));
}

function textMatches(search: string, parts: string[]): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return parts.join(' ').toLowerCase().includes(needle);
}

function titleTokens(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 5 && !STOP_WORDS.has(token));
}
