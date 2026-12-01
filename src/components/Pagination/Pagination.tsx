import { Button } from '../Button/Button';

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
  return (
    <nav className="mt-12 flex items-center justify-center gap-4" aria-label="Briefing pages">
      <Button
        variant="quiet"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1 || isLoading}
      >
        Previous
      </Button>
      <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
        Page {page}
      </span>
      <Button
        variant="quiet"
        onClick={() => onPage(page + 1)}
        disabled={isLastPage || isLoading}
      >
        Next
      </Button>
    </nav>
  );
}
