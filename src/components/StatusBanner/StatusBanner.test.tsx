import { render, screen } from '@testing-library/react';
import { StatusBanner } from './StatusBanner';
import { describe, it, expect } from 'vitest';

describe('StatusBanner', () => {
  it('renders nothing when idle or ready', () => {
    const { container: idle } = render(<StatusBanner status="idle" error={null} />);
    expect(idle.firstChild).toBeNull();

    const { container: ready } = render(<StatusBanner status="ready" error={null} />);
    expect(ready.firstChild).toBeNull();
  });

  it('renders fetching message', () => {
    render(<StatusBanner status="fetching" error={null} />);
    const message = screen.getByText(/Fetching headlines/i);
    expect(message).toBeInTheDocument();
    expect(message.parentElement?.className).toContain('bg-amber-50');
    expect(message.parentElement?.className).toContain('text-status-ink');
    expect(message.parentElement?.className).not.toContain('violet');
    expect(message.parentElement?.querySelector('[data-spinner]')).toBeTruthy();
  });

  it('renders summarising message', () => {
    render(<StatusBanner status="summarising" error={null} />);
    expect(screen.getByText(/Gemini is reading/i)).toBeInTheDocument();
  });

  it('renders error message', () => {
    render(<StatusBanner status="error" error="API Key invalid" />);
    expect(screen.getByText(/API Key invalid/i)).toBeInTheDocument();
    expect(screen.getByText(/Please try again/i)).toBeInTheDocument();
  });

  it('does not repeat a retry sentence that is already in the error', () => {
    render(
      <StatusBanner
        status="error"
        error="The news service is unavailable. Please try again."
      />,
    );
    expect(screen.getByText('The news service is unavailable. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText(/Please try again\. Please try again/i)).toBeNull();
  });

  it('renders a request-limit message without calling it a crash', () => {
    render(
      <StatusBanner
        status="error"
        error="News rate limit exceeded. Please try again later."
      />,
    );
    expect(screen.getByText('Request limit reached')).toBeInTheDocument();
    expect(screen.queryByText('Generation Failed')).toBeNull();
  });
});
