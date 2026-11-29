import type { DigestItem } from '../domain/index';

/**
 * How many newspaper columns to open for the stories under the lead.
 * A fourth column is used only when each column can hold at least two stories.
 *
 * @param storyCount - Stories remaining after the lead.
 * @param viewportColumns - Columns the window is wide enough to show, from 1 to 4.
 * @returns A column count that will not leave an empty column.
 */
export function newsprintColumnCount(storyCount: number, viewportColumns: number): number {
  if (storyCount <= 0) {
    return 0;
  }

  const preferred = Math.min(Math.max(Math.floor(viewportColumns), 1), 4);
  let count = Math.min(preferred, storyCount);
  if (count === 4 && storyCount < 8) {
    count = 3;
  }
  return Math.min(count, storyCount);
}

/**
 * Places each story in the column that currently holds the least text.
 *
 * @param items - Stories to place, in reading order.
 * @param columnCount - How many columns to fill.
 * @param weightOf - Text length used to keep columns even.
 * @returns One list per filled column. Empty columns are omitted.
 */
export function packNewsprintColumns<T>(
  items: T[],
  columnCount: number,
  weightOf: (item: T) => number,
): T[][] {
  if (items.length === 0 || columnCount <= 0) {
    return [];
  }

  const count = Math.min(columnCount, items.length);
  const columns = Array.from({ length: count }, () => ({ items: [] as T[], weight: 0 }));

  for (const item of items) {
    let lightest = 0;
    for (let index = 1; index < columns.length; index += 1) {
      if (columns[index].weight < columns[lightest].weight) {
        lightest = index;
      }
    }
    columns[lightest].items.push(item);
    columns[lightest].weight += weightOf(item);
  }

  return columns.filter((column) => column.items.length > 0).map((column) => column.items);
}

/**
 * Rough length of a story, used so one column does not collect every long piece.
 *
 * @param item - Digest story.
 * @returns Combined length of the headline, description, and insight.
 */
export function storyWeight(item: DigestItem): number {
  return item.article.title.length + (item.article.description ?? '').length + item.aiReason.length;
}
