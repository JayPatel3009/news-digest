import { newsprintHeadlineClass } from '../../utils/newsprintHeadline';
import type { DigestItem } from '../../domain/index';
import { relativeTime } from '../../utils/relativeTime';
import { sanitizeUrl } from '../../utils/sanitizeUrl';
import { ScoreBar } from '../ScoreBar/ScoreBar';
import { useDeepDive } from '../../hooks/useDeepDive';
import { useDigestStore } from '../../store/digestStore';
import { clampRelevanceScore } from '../../utils/relevanceScore';

interface ArticleCardProps {
  item: DigestItem;
  index: number;
  isFromCache?: boolean;
  /** Classic keeps the stacked list. Newsprint turns the card into a bordered block. */
  layout?: 'classic' | 'newsprint';
  /** Saved stories from an earlier briefing have no live score. */
  showScore?: boolean;
}

/**
 * Renders an individual article within the digest with AI analysis,
 * relevance score, bookmarking, and on-demand interactive deep dives.
 */
export function ArticleCard({
  item,
  index,
  isFromCache,
  layout = 'classic',
  showScore = true,
}: ArticleCardProps) {
  const { article, relevanceScore, aiReason } = item;
  const safeUrl = sanitizeUrl(article.url);
  const { activeQuestion, answers, isLoading, error, ask, close } = useDeepDive();
  const { bookmarks, toggleBookmark, newArticleUrls, toggleMutedSource, mutedSources } = useDigestStore();
  const isBookmarked = bookmarks.some((b) => b.id === article.id);
  const isNew = newArticleUrls.includes(article.url);
  const sourceMuted = sourceListed(mutedSources, article.sourceName);

  const delayClass = isFromCache ? '' : `digest-delay-${Math.min(index, 6)}`;
  const animationClasses = isFromCache ? '' : `animate-fade-in opacity-0 ${delayClass}`;
  const displayScore = clampRelevanceScore(relevanceScore);
  const isNewsprint = layout === 'newsprint';
  const isLead = isNewsprint && index === 0;

  const frameClass = isLead
    ? `newsprint-lead group ${animationClasses}`
    : isNewsprint
      ? `newsprint-story group ${animationClasses}`
      : `group py-8 border-b border-gray-100 last:border-0 transition-all ${animationClasses}`;

  const headlineClass = isLead
    ? 'text-3xl md:text-5xl font-serif font-bold text-gray-900 leading-[1.05] break-words group-hover:text-amber-700 transition-colors'
    : isNewsprint
      ? `${newsprintHeadlineClass(article.id)} font-serif font-bold text-gray-900 break-words group-hover:text-amber-700 transition-colors`
      : 'text-xl md:text-2xl font-serif font-bold text-gray-900 leading-tight group-hover:text-amber-700 transition-colors';

  return (
    <div className={frameClass}>
      <div className={isNewsprint ? 'block' : 'grid grid-cols-1 md:grid-cols-[1fr_120px] gap-6 items-start'}>
        <div className={isNewsprint ? 'space-y-2' : 'space-y-4'}>
          <div className={isNewsprint ? 'flex items-start justify-between gap-2' : 'flex items-center justify-between'}>
            <div className={isNewsprint ? 'flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0' : 'flex items-center gap-3'}>
              {showScore && (
                <span className="text-[10px] font-bold text-amber-600 uppercase tracking-widest px-2 py-0.5 bg-amber-50 rounded-sm">
                  Score {displayScore}%
                </span>
              )}
              {isNew && (
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest px-2 py-0.5 bg-emerald-50 rounded-sm">
                  New
                </span>
              )}
              <span className={`text-[10px] font-medium text-gray-400 uppercase tracking-widest${isNewsprint ? ' break-words' : ''}`}>
                {article.sourceName} • {relativeTime(article.publishedAt)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => toggleBookmark(article)}
              className={`${isNewsprint ? 'shrink-0 ' : ''}text-xs px-2.5 py-1 rounded-full border transition-all cursor-pointer flex items-center gap-1 ${
                isBookmarked
                  ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
                  : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700'
              }`}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
            >
              <span>{isBookmarked ? '★' : '☆'}</span>
              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 no-print">
            <button
              type="button"
              onClick={() => toggleMutedSource(article.sourceName)}
              className={sourceButtonClass(sourceMuted)}
              aria-pressed={sourceMuted}
              aria-label={`Hide stories from ${article.sourceName}`}
              title="Remove this publisher from the briefing"
            >
              Hide source
            </button>
          </div>

          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <h3 className={headlineClass}>
                {article.title}
              </h3>
            </a>
          ) : (
            <h3 className={headlineClass}>
              {article.title}
            </h3>
          )}

          <p className={isNewsprint
            ? 'text-sm text-gray-700 leading-snug'
            : 'text-sm md:text-base text-gray-600 leading-relaxed max-w-2xl'}
          >
            {article.description}
          </p>

          <div className={isNewsprint ? 'border-t border-gray-200 pt-2' : 'pl-4 border-l-2 border-gray-100 py-1'}>
            <p className="text-xs md:text-sm text-gray-500 font-medium italic leading-snug">
              AI Insight: {aiReason}
            </p>
          </div>

          <div className="pt-2 no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mr-1">
                Deep Dive:
              </span>
              <button
                type="button"
                onClick={() => ask(article, 'eli5')}
                className={diveButtonClass(activeQuestion === 'eli5', isNewsprint)}
                aria-label="Explain simply"
              >
                💡 Explain simply
              </button>
              <button
                type="button"
                onClick={() => ask(article, 'counter')}
                className={diveButtonClass(activeQuestion === 'counter', isNewsprint)}
                aria-label="Counter arguments"
              >
                ⚖️ Counter-arguments
              </button>
              <button
                type="button"
                onClick={() => ask(article, 'impact')}
                className={diveButtonClass(activeQuestion === 'impact', isNewsprint)}
                aria-label="Strategic impact"
              >
                📈 Strategic impact
              </button>
            </div>

            {/* Deep Dive Answer Panel */}
            {activeQuestion && (
              <div className="mt-3 p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-md relative text-xs leading-relaxed animate-fade-in">
                <button
                  type="button"
                  onClick={close}
                  className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 text-xs px-1 cursor-pointer"
                  aria-label="Close deep dive"
                >
                  ✕
                </button>
                {isLoading ? (
                  <div className="flex items-center gap-2 text-amber-800 py-1">
                    <div className="w-3 h-3 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                    <span className="italic">Gemini is analyzing this perspective...</span>
                  </div>
                ) : error ? (
                  <p className="text-red-700 py-1">{error}</p>
                ) : (
                  <p className="text-gray-800 pr-5 py-0.5">
                    {answers[activeQuestion]}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className={isNewsprint || !showScore ? 'hidden' : 'hidden md:block pt-2'}>
          <ScoreBar score={relevanceScore} />
          <p className="mt-2 text-[10px] font-bold text-gray-400 uppercase tracking-tighter text-right">
            Relevance
          </p>
        </div>
      </div>
    </div>
  );
}

function sourceListed(list: string[], source: string): boolean {
  const name = source.trim().toLowerCase();
  return list.some((item) => item.toLowerCase() === name);
}

function sourceButtonClass(selected: boolean): string {
  const tone = selected
    ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
    : 'border-gray-200 text-gray-500 hover:border-red-300';
  return `text-[10px] px-2 py-0.5 rounded-full border cursor-pointer ${tone}`;
}

function diveButtonClass(active: boolean, compact: boolean): string {
  const size = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';
  const tone = active
    ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-xs'
    : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50';
  return `${size} rounded-full font-medium border transition-all cursor-pointer ${tone}`;
}
