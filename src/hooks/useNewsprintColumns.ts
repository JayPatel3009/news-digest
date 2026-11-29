import { useEffect, useState } from 'react';
import { newsprintColumnCount } from '../utils/packNewsprintColumns';

/**
 * Reads how many newspaper columns the current window can hold.
 *
 * @returns 1, 2, 3, or 4.
 */
export function viewportNewsprintColumns(): number {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 1;
  }
  if (window.matchMedia('(min-width: 1440px)').matches) {
    return 4;
  }
  if (window.matchMedia('(min-width: 1024px)').matches) {
    return 3;
  }
  if (window.matchMedia('(min-width: 768px)').matches) {
    return 2;
  }
  return 1;
}

/**
 * Column count for the stories under the lead, updated when the window crosses a breakpoint.
 *
 * @param storyCount - Stories remaining after the lead.
 * @returns A count that matches the viewport and the number of stories.
 */
export function useNewsprintColumns(storyCount: number): number {
  const [viewportColumns, setViewportColumns] = useState(viewportNewsprintColumns);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const queries = [
      window.matchMedia('(min-width: 1440px)'),
      window.matchMedia('(min-width: 1024px)'),
      window.matchMedia('(min-width: 768px)'),
    ];
    const update = () => setViewportColumns(viewportNewsprintColumns());
    update();
    queries.forEach((query) => query.addEventListener('change', update));
    return () => queries.forEach((query) => query.removeEventListener('change', update));
  }, []);

  return newsprintColumnCount(storyCount, viewportColumns);
}
