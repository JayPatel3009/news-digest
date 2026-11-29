interface PaginationProps {
  /** Page currently on screen. */
  page: number;
  /** True when this page is known to be the last one. */
  isLastPage: boolean;
  /** True while a page is being fetched or summarised. */
  isLoading: boolean;
  /** Opens a page, using the cache when that page was already loaded. */
  onPage: (page: number) => void;
}

/**
 * Previous and next controls for the briefing. Ten stories fit on each page.
 */
export function Pagination({ page, isLastPage, isLoading, onPage }: PaginationProps) {
  const buttonClass = 'px-4 py-2 text-xs font-bold rounded-full border border-gray-200 bg-white text-gray-700 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

  return (
    <nav className="mt-12 flex items-center justify-center gap-4" aria-label="Briefing pages">
      <button
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1 || isLoading}
        className={buttonClass}
      >
        Previous
      </button>
      <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
        Page {page}
      </span>
      <button
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={isLastPage || isLoading}
        className={buttonClass}
      >
        Next
      </button>
    </nav>
  );
}
