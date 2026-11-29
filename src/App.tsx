import { useDigest } from './hooks/useDigest';
import { useDigestStore } from './store/digestStore';
import { TopicSelector } from './components/TopicSelector/TopicSelector';
import { BriefingControls } from './components/BriefingControls/BriefingControls';
import { StatusBanner } from './components/StatusBanner/StatusBanner';
import { DigestHeader } from './components/DigestHeader/DigestHeader';
import { ExecutiveSummary } from './components/ExecutiveSummary/ExecutiveSummary';
import { ArticleCard } from './components/ArticleCard/ArticleCard';
import { SavedShelf } from './components/SavedShelf/SavedShelf';
import { LayoutToggle } from './components/LayoutToggle/LayoutToggle';
import { Pagination } from './components/Pagination/Pagination';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useNewsprintColumns } from './hooks/useNewsprintColumns';
import type { DigestItem } from './domain/index';
import { GEMINI_MODEL_LABEL } from './utils/geminiModel';
import { packNewsprintColumns, storyWeight } from './utils/packNewsprintColumns';
import { presentDigest } from './utils/presentStories';

/**
 * Main application component.
 * Layout: Header -> TopicSelector -> Status -> DigestContent | EmptyState
 */
function App() {
  const { digest, status, error, generate, openPage, pageNotice, currentPage, isLastPage } = useDigest();
  const { bookmarks, showBookmarksOnly, setShowBookmarksOnly, layout, briefingSearch, mutedSources } = useDigestStore();

  const isGenerating = status === 'fetching' || status === 'summarising';
  const hasContent = !!digest || !!pageNotice || (showBookmarksOnly && bookmarks.length > 0);
  const showPrompt = !hasContent && !isGenerating;
  const groups = presentDigest(digest?.items ?? [], {
    search: briefingSearch,
    mutedSources,
  });

  return (
    <div className="min-h-screen bg-[#fafaf9] selection:bg-amber-100">
      <a
        href="#briefing"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2"
      >
        Skip to briefing
      </a>
      <div className={layout === 'newsprint'
        ? 'w-full px-4 sm:px-6 lg:px-10 py-10 md:py-14'
        : 'max-w-4xl mx-auto px-6 py-12 md:py-20'}>
        {/* Global Header */}
        <header className="mb-12 text-center space-y-4">
          <div className="inline-block px-4 py-1 border-y border-gray-900">
            <h1 className="text-4xl md:text-6xl font-serif font-black text-gray-900 tracking-tight uppercase">
              The Daily Digest
            </h1>
          </div>
          <p className="font-serif italic text-gray-500 text-lg md:text-xl">
            A curated briefing of the world's news, filtered by AI for your interests.
          </p>
          <div className="no-print">
            <LayoutToggle />
          </div>
        </header>

        <div className="no-print">
          <TopicSelector />
          {hasContent && <BriefingControls />}
        </div>
        <StatusBanner status={status} error={error} />

        <main id="briefing" className="mt-8">
          {/* Empty State / Initial View */}
          {showPrompt && (
            <div className="py-24 text-center space-y-8 animate-fade-in">
              <div className="max-w-md mx-auto space-y-4">
                <p className="text-gray-500 font-serif italic text-xl">
                  Your personalized briefing is ready to be compiled.
                </p>
                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">
                  Select your topics above to begin.
                </p>
              </div>
              <button
                onClick={() => generate()}
                disabled={isGenerating}
                className="group relative px-12 py-4 bg-gray-900 text-white font-bold rounded-sm overflow-hidden transition-all hover:bg-amber-600 active:scale-95"
              >
                <span className="relative z-10 uppercase tracking-[0.2em] text-sm">Compile My Digest</span>
              </button>
            </div>
          )}

          {/* Digest Content */}
          {hasContent && (
            <div className={layout === 'newsprint' ? 'space-y-6' : 'space-y-12'}>
              <DigestHeader />
              <div className={layout === 'newsprint' ? '' : 'max-w-3xl mx-auto'}>
                {digest && (
                  <ExecutiveSummary
                    summary={digest.executiveSummary}
                    status={status}
                    layout={layout === 'newsprint' ? 'newsprint' : 'classic'}
                  />
                )}
                {pageNotice && !digest ? (
                  <div className="py-16 text-center space-y-3">
                    <p className="text-gray-500 font-serif italic text-lg">{pageNotice}</p>
                  </div>
                ) : showBookmarksOnly ? (
                  bookmarks.length === 0 ? (
                    <EmptySavedStories onShowAll={() => setShowBookmarksOnly(false)} />
                  ) : (
                    <SavedShelf bookmarks={bookmarks} digestItems={digest?.items ?? []} search={briefingSearch} />
                  )
                ) : layout === 'newsprint' ? (
                  groups.length === 0 ? (
                    <p className="py-16 text-center text-gray-500 font-serif italic">No stories match this view.</p>
                  ) : (
                    <NewsprintStories groups={groups} isFromCache={digest?.isFromCache} />
                  )
                ) : (
                  <div className="mt-16 divide-y divide-gray-100">
                    {groups.length === 0 ? (
                      <p className="py-16 text-center text-gray-500 font-serif italic">No stories match this view.</p>
                    ) : (
                      groups.map((group) => (
                        <div key={group[0].article.id}>
                          {group.map((item, index) => (
                            <ArticleCard
                              key={item.article.id}
                              item={item}
                              index={index}
                              isFromCache={digest?.isFromCache}
                            />
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                )}
                {!showBookmarksOnly && (
                  <Pagination
                    page={currentPage}
                    isLastPage={isLastPage}
                    isLoading={isGenerating}
                    onPage={openPage}
                  />
                )}
              </div>
            </div>
          )}
        </main>

        <footer className={`${layout === 'newsprint' ? 'mt-10 pt-8' : 'mt-32 pt-12'} border-t border-gray-200 text-center space-y-2`}>
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-[0.3em]">
            Powered by{' '}
            <a
              href="https://currentsapi.services/"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Currents
            </a>
            {' '}and {GEMINI_MODEL_LABEL}
          </p>
          <p className="text-[10px] text-gray-400">
            Headlines link to the publisher. AI summaries are generated from those short descriptions.
          </p>
        </footer>
      </div>
    </div>
  );
}

const NEWSPRINT_GRID = ['grid-cols-1', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4'] as const;

/**
 * Lead story across the page, then the rest packed into even newspaper columns.
 */
function NewsprintStories({ groups, isFromCache }: { groups: DigestItem[][]; isFromCache?: boolean }) {
  const items = groups.flat();
  const lead = items[0];
  const rest = items.slice(1);
  const columnCount = useNewsprintColumns(rest.length);
  const columns = packNewsprintColumns(rest, columnCount, storyWeight);
  const gridClass = NEWSPRINT_GRID[columns.length] ?? 'grid-cols-1';

  return (
    <div>
      {lead && (
        <ArticleCard
          item={lead}
          index={0}
          isFromCache={isFromCache}
          layout="newsprint"
        />
      )}
      {columns.length > 0 && (
        <div className={`grid items-start ${gridClass}`}>
          {columns.map((column, columnIndex) => (
            <div
              key={column[0].article.id}
              className={columnIndex > 0 ? 'border-l border-stone-300 pl-5 ml-3' : ''}
            >
              {column.map((item, index) => (
                <ArticleCard
                  key={item.article.id}
                  item={item}
                  index={index + 1}
                  isFromCache={isFromCache}
                  layout="newsprint"
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Empty state for the saved-stories filter.
 */
function EmptySavedStories({ onShowAll }: { onShowAll: () => void }) {
  return (
    <div className="py-16 text-center space-y-3">
      <p className="text-gray-500 font-serif italic text-lg">No saved stories yet.</p>
      <p className="text-gray-400 text-xs">Click the "Save" button on any article card to bookmark stories for later reading.</p>
      <div>
        <button
          type="button"
          onClick={onShowAll}
          className="mt-4 px-4 py-2 bg-gray-900 text-white text-xs font-bold rounded-full hover:bg-amber-600 transition-colors cursor-pointer"
        >
          View All Stories
        </button>
      </div>
    </div>
  );
}

/**
 * Production entry point for the application.
 * Wraps the main App in an ErrorBoundary for robust failure handling.
 * 
 * @returns The application component tree.
 */
export default function AppWithErrorBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
