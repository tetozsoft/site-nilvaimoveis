// ── Property photo gallery helpers (pure, unit-tested) ──

/** Minimum horizontal finger travel, in pixels, that counts as a swipe. */
export const SWIPE_THRESHOLD_PX = 40;

/** Keeps a photo index inside [0, length), wrapping in both directions. */
export function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/**
 * Converts a finished touch gesture into a gallery step.
 * Returns 1 (next photo) for a swipe to the left, -1 (previous photo) for a
 * swipe to the right, and 0 for taps or mostly vertical page scrolls.
 */
export function swipeStep(dx: number, dy: number, threshold = SWIPE_THRESHOLD_PX): -1 | 0 | 1 {
  if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
