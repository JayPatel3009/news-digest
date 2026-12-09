import { resolveTheme, type ThemeChoice } from './readerPreferences';

/**
 * Sets the document theme so the CSS variables switch.
 * This stays out of the preference parser because the server imports that file.
 *
 * @param theme - The stored choice, including match-the-system.
 */
export function applyDocumentTheme(theme: ThemeChoice): void {
  if (typeof document === 'undefined') {
    return;
  }
  const prefersDark = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = resolveTheme(theme, prefersDark);
}
