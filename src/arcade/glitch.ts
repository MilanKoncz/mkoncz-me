/**
 * Track names flicker between misspellings, never the original.
 * All spellings stand in one grid cell (class "glitch", one span each), so the widest holds the room
 * and nothing moves. A change is a swap of letters, no change in brightness, and never more than
 * three a second (one every 0.35 to 0.6 s) during a burst, a burst of a few changes, then the name rests. Reduced motion: no bursts.
 */
const calm = (): boolean =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Builds the stacked spellings into an element; the first one shows. */
export function stack(el: HTMLElement, names: readonly string[]): void {
  el.replaceChildren(
    ...names.map((name, i) => {
      const span = document.createElement('span');
      span.textContent = name;
      if (i > 0) span.className = 'off';
      return span;
    }),
  );
}

/** Plays one burst of changes on a stack. Returns a function that stops it. */
export function burst(el: HTMLElement, changes = 4): () => void {
  const spans = Array.from(el.children) as HTMLElement[];
  if (spans.length < 2 || calm()) return () => undefined;
  let current = spans.findIndex((span) => !span.classList.contains('off'));
  let left = changes;
  let timer = 0;
  const step = (): void => {
    const next =
      (current + 1 + Math.floor(Math.random() * (spans.length - 1))) %
      spans.length;
    spans[current]?.classList.add('off');
    spans[next]?.classList.remove('off');
    current = next;
    left -= 1;
    if (left > 0) timer = window.setTimeout(step, 350 + Math.random() * 250);
  };
  timer = window.setTimeout(step, 350);
  return () => window.clearTimeout(timer);
}
