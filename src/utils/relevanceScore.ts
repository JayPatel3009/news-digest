/**
 * Clamps a model score into the 0–100 range the briefing displays.
 * Non-finite values become 0. Values are not rescaled from 0–1 or 1–10.
 *
 * @param value - Score returned by the model.
 * @returns An integer from 0 to 100.
 */
export function clampRelevanceScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}
