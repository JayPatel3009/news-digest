import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('uses a pointer and the shared filled style', () => {
    render(<Button>Sign in</Button>);
    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(button.className).toContain('cursor-pointer');
    expect(button.className).toContain('bg-gray-900');
    expect(button.className).toContain('rounded-full');
    expect(button.className).toContain('hover:bg-amber-600');
  });

  it('shows the spinner and blocks another click while busy', () => {
    render(<Button busy>Sign in</Button>);
    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('[data-spinner]')).toBeTruthy();
    expect(button.className).toContain('disabled:cursor-not-allowed');
  });

  it('links to another route with the outlined style', () => {
    render(
      <MemoryRouter>
        <Button to="/sign-up" variant="quiet">Create account</Button>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Create account' });
    expect(link).toHaveAttribute('href', '/sign-up');
    expect(link.className).toContain('border-gray-900');
    expect(link.className).toContain('cursor-pointer');
  });

  it('does not call the handler when disabled', () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Next</Button>);
    screen.getByRole('button', { name: 'Next' }).click();
    expect(onClick).not.toHaveBeenCalled();
  });
});
