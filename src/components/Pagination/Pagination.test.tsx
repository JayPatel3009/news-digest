import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('moves to the next page', () => {
    const onPage = vi.fn();
    render(<Pagination page={1} isLastPage={false} isLoading={false} onPage={onPage} />);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(onPage).toHaveBeenCalledWith(2);
  });

  it('disables previous on the first page and next on the last page', () => {
    const onPage = vi.fn();
    const { rerender } = render(
      <Pagination page={1} isLastPage={false} isLoading={false} onPage={onPage} />,
    );

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    rerender(<Pagination page={2} isLastPage isLoading={false} onPage={onPage} />);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onPage).toHaveBeenCalledWith(1);
  });
});
