/**
 * Both open lines start each repeat with a gap. Move the cover to the middle
 * of a gap and reveal the first pair together, in either scroll direction.
 * The vertical pattern starts again immediately after the ring.
 */
export function dashProgress(
  distance: number,
  length: number,
  dash: number,
  afterRing = 0,
): number {
  if (distance <= 0) return 0;
  if (distance >= length) return 1;
  const before = distance < afterRing;
  const start = before ? 0 : afterRing;
  const limit = before ? afterRing : length;
  const step = 2 * dash;
  const count = Math.round((distance - start) / step);
  const visible = count < 2 ? 0 : count * step + dash / 2;
  return Math.min(start + visible, limit) / length;
}
