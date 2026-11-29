import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Article } from '../../domain/index';
import { SavedShelf } from './SavedShelf';

vi.mock('../../adapters/GeminiAdapter', () => ({
  askDeepDive: vi.fn(),
}));

const saved: Article = {
  id: 'saved-1',
  title: 'A story kept for later',
  description: 'Details',
  url: 'https://example.com/saved',
  sourceName: 'Example',
  publishedAt: '2026-11-27T00:00:00.000Z',
  topicId: 'tech',
};

describe('SavedShelf', () => {
  it('shows a saved story that is not in the current digest', () => {
    render(<SavedShelf bookmarks={[saved]} digestItems={[]} search="" />);
    expect(screen.getByText('A story kept for later')).toBeInTheDocument();
    expect(screen.getByText(/Saved from an earlier briefing/i)).toBeInTheDocument();
    expect(screen.queryByText(/Score/i)).toBeNull();
  });
});
