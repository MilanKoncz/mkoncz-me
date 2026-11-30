/**
 * Glitching names. Every name stands in one grid cell with all its spellings (one span each), so the widest
 * holds the room and nothing moves. Now and then a short burst (about a quarter second) runs over a name:
 * slices shift sideways, offset copies in blue and white show at reduced opacity, the name trembles, and in the
 * middle of the burst the whole name changes to another spelling. Each name keeps its own random rhythm.
 *
 * Safe for the eyes: no change in brightness of large areas, only clip-path, transform and opacity, and never
 * more than three bursts a second on the whole page. With reduced motion there are no bursts at all.
 */
const BURST_MS = 240;
const MAX_PER_SECOND = 3;
const recent: number[] = [];

const calm = (): boolean =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A slot for a burst now, or false if three already ran in the last second. */
function slot(now: number): boolean {
  while (recent.length && now - (recent[0] ?? 0) > 1000) recent.shift();
  if (recent.length >= MAX_PER_SECOND) return false;
  recent.push(now);
  return true;
}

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
  el.dataset['text'] = names[0] ?? '';
}

/** One burst: slices and copies for a moment, the spelling changes halfway. settle: back to the first spelling at the end. */
function burst(el: HTMLElement, settle: boolean): void {
  const spans = Array.from(el.children) as HTMLElement[];
  el.classList.remove('burst');
  // Restart the animation even if the last burst has only just ended.
  void el.offsetWidth;
  el.classList.add('burst');
  window.setTimeout(() => {
    if (spans.length > 1) {
      const current = spans.findIndex(
        (span) => !span.classList.contains('off'),
      );
      const next =
        (current + 1 + Math.floor(Math.random() * (spans.length - 1))) %
        spans.length;
      spans[current]?.classList.add('off');
      spans[next]?.classList.remove('off');
      el.dataset['text'] = spans[next]?.textContent ?? '';
    }
  }, BURST_MS / 2);
  window.setTimeout(() => {
    el.classList.remove('burst');
    if (settle && spans.length > 1) {
      spans.forEach((span, i) => span.classList.toggle('off', i > 0));
      el.dataset['text'] = spans[0]?.textContent ?? '';
    }
  }, BURST_MS);
}

/**
 * Keeps a name glitching: a burst every 1.2 to 3 s (or the given range), the first after a random delay,
 * so names on one page never move together. settle: the name returns to its first spelling after each burst
 * (for a heading that is spelt right and only stutters). Returns a function that stops it.
 */
export function glitch(
  el: HTMLElement,
  every: [number, number] = [1200, 3000],
  settle = false,
): () => void {
  if (!el.dataset['text'])
    el.dataset['text'] = el.children[0]?.textContent ?? '';
  let timer = 0;
  // Names off screen rest, so the three bursts a second go to the ones in view.
  let visible = true;
  const watch = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
  });
  watch.observe(el);
  const [min, max] = every;
  const wait = (): number => min + Math.random() * (max - min);
  const tick = (): void => {
    if (calm() || document.hidden || !visible) {
      timer = window.setTimeout(tick, wait());
      return;
    }
    if (!slot(performance.now())) {
      timer = window.setTimeout(tick, 300 + Math.random() * 300);
      return;
    }
    burst(el, settle);
    timer = window.setTimeout(tick, wait());
  };
  timer = window.setTimeout(tick, 200 + Math.random() * max);
  return () => {
    window.clearTimeout(timer);
    watch.disconnect();
  };
}
