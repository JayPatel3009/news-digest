const HEADLINES = [
  'text-lg leading-snug',
  'text-xl leading-tight',
  'text-2xl leading-[1.15]',
] as const;

/**
 * Picks a stable headline size for a newsprint story.
 * The same article always keeps the same size, so the page does not jump on re-render.
 *
 * @param articleId - Stable article id.
 * @returns Tailwind size classes for the headline.
 */
export function newsprintHeadlineClass(articleId: string): string {
  let hash = 0;
  for (let index = 0; index < articleId.length; index += 1) {
    hash = (hash * 31 + articleId.charCodeAt(index)) >>> 0;
  }
  return HEADLINES[hash % HEADLINES.length];
}
