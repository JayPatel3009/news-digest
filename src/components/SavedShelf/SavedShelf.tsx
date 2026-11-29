import type { Article, DigestItem } from '../../domain/index';
import { articleMatchesSearch } from '../../utils/presentStories';
import { ArticleCard } from '../ArticleCard/ArticleCard';

interface SavedShelfProps {
  bookmarks: Article[];
  digestItems: DigestItem[];
  search: string;
}

/**
 * Saved stories from this browser, including ones that are not on the current page.
 */
export function SavedShelf({ bookmarks, digestItems, search }: SavedShelfProps) {
  const visible = bookmarks.filter((article) => articleMatchesSearch(article, search));

  if (visible.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-gray-500 font-serif italic text-lg">No saved stories match.</p>
      </div>
    );
  }

  return (
    <section aria-label="Saved stories" className="divide-y divide-gray-100">
      <h2 className="text-sm font-bold uppercase tracking-widest text-gray-500 pb-4">Saved stories</h2>
      {visible.map((article, index) => {
        const live = digestItems.find((item) => item.article.id === article.id);
        const item: DigestItem = live ?? {
          article,
          relevanceScore: 0,
          aiReason: 'Saved from an earlier briefing.',
        };
        return (
          <ArticleCard
            key={article.id}
            item={item}
            index={index}
            showScore={Boolean(live)}
          />
        );
      })}
    </section>
  );
}
