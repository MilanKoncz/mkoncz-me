/**
 * Changes the greeting quietly, once round: English, German, Hungarian, Korean, and back to English,
 * where it stays. Only loaded with motion allowed. Waits while the tab is hidden.
 */
const seconds = (name: string, fallback: number): number => {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed)) return fallback;
  return value.endsWith('ms') ? parsed / 1000 : parsed;
};

export function start(): void {
  const versions = document.querySelectorAll<HTMLElement>(
    '[data-greeting] .version',
  );
  if (versions.length < 2) return;
  const hold =
    (seconds('--greeting-hold', 3.2) + seconds('--greeting-fade', 0.6)) * 1000;
  let shown = 0;

  const show = (index: number): void => {
    versions[shown]?.classList.remove('shown');
    shown = index;
    versions[shown]?.classList.add('shown');
  };
  const next = (): void => {
    if (document.hidden) {
      window.setTimeout(next, hold);
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(0);
      return;
    }
    show((shown + 1) % versions.length);
    if (shown !== 0) window.setTimeout(next, hold);
  };
  window.setTimeout(next, hold);
}
