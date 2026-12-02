import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('announces a label when one is given', () => {
    render(<Spinner label="Checking your account" />);
    expect(screen.getByRole('status', { name: 'Checking your account' })).toBeInTheDocument();
  });

  it('stays decorative when it sits beside a button label', () => {
    const { container } = render(<Spinner />);
    const mark = container.querySelector('[data-spinner]');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark?.className).toContain('border-amber-600');
  });
});
