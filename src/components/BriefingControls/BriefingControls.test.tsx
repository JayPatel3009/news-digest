import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useDigestStore } from '../../store/digestStore';
import { BriefingControls } from './BriefingControls';

describe('BriefingControls', () => {
  beforeEach(() => {
    localStorage.clear();
    useDigestStore.setState({
      windowDays: 7,
      language: 'en',
      country: 'any',
      briefingSearch: '',
      mutedSources: ['Example'],
    });
  });

  it('changes the window and clears a muted source', () => {
    render(<BriefingControls />);

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(useDigestStore.getState().windowDays).toBe(1);

    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });
    expect(useDigestStore.getState().language).toBe('fr');

    fireEvent.click(screen.getByRole('button', { name: 'Show Example' }));
    expect(useDigestStore.getState().mutedSources).toEqual([]);
  });
});
