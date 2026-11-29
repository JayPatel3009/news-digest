import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutToggle } from './LayoutToggle';
import { useDigestStore } from '../../store/digestStore';

describe('LayoutToggle', () => {
  beforeEach(() => {
    useDigestStore.setState({ layout: 'classic' });
    localStorage.clear();
  });

  it('switches to newsprint without requesting news', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(<LayoutToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Newsprint' }));

    expect(useDigestStore.getState().layout).toBe('newsprint');
    expect(screen.getByRole('button', { name: 'Newsprint' })).toHaveAttribute('aria-pressed', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
