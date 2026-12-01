/**
 * The header at work: the progress strip fills as the page scrolls, the mark of the section at the
 * reading line is current, the marks before it are passed. Between two marks the fill follows the
 * page; with reduced motion it jumps from mark to mark. The page keeps the header's height as scroll
 * padding, so a jump to a section is not covered. On a phone the menu button opens the sections.
 */

const header = document.querySelector<HTMLElement>('[data-header]');
const strip = header?.querySelector<HTMLElement>('[data-strip]');
const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
/** The line in the window, from the top, at which a section counts as reached. */
const LINE = 0.4;

const links = Array.from(
  strip?.querySelectorAll<HTMLAnchorElement>('a[data-mark]') ?? [],
);
const targets = links.map((a) => document.getElementById(a.dataset.mark ?? ''));
let tops: number[] = [];
let queued = false;

function measure(): void {
  if (!header) return;
  tops = targets.map((t) =>
    t ? t.getBoundingClientRect().top + window.scrollY : Infinity,
  );
  const collapse = parseFloat(getComputedStyle(header).top) || 0;
  root.style.setProperty('--header-h', `${header.offsetHeight + collapse}px`);
}

function update(): void {
  queued = false;
  if (!strip) return;
  const height = root.scrollHeight;
  const view = window.innerHeight;
  const atEnd = window.scrollY + view >= height - 2;
  let progress: number;

  if (!links.length) {
    progress = height > view ? window.scrollY / (height - view) : 1;
  } else {
    const line = window.scrollY + view * LINE;
    const last = links.length - 1;
    let active = -1;
    tops.forEach((top, i) => {
      if (top <= line) active = i;
    });
    if (atEnd) active = last;
    if (active < 0) progress = 0;
    else if (active >= last || reduce.matches) progress = active / last;
    else {
      const from = tops[active] ?? 0;
      const to = tops[active + 1] ?? from;
      const part = to > from ? Math.min(1, (line - from) / (to - from)) : 0;
      progress = (active + part) / last;
    }
    links.forEach((a, i) => {
      if (i === active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
      a.toggleAttribute('data-passed', i < active);
    });
  }
  strip.style.setProperty(
    '--progress',
    String(Math.max(0, Math.min(1, progress))),
  );
}

function queue(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

if (header) {
  measure();
  update();
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => {
    measure();
    queue();
  });
  window.addEventListener('load', () => {
    measure();
    queue();
  });
  new ResizeObserver(() => {
    measure();
    queue();
  }).observe(document.body);
  reduce.addEventListener('change', queue);
}

// The menu on a phone: a disclosure, closed by Escape, a chosen link or a tap elsewhere.
const menu = header?.querySelector<HTMLButtonElement>('[data-menu]');
const nav = header?.querySelector<HTMLElement>('[data-nav]');

function setOpen(open: boolean, refocus = false): void {
  if (!menu || !nav) return;
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
  nav.toggleAttribute('data-open', open);
  if (!open && refocus) menu.focus();
}

if (menu && nav) {
  menu.addEventListener('click', () => {
    setOpen(menu.getAttribute('aria-expanded') !== 'true');
  });
  nav.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.hasAttribute('data-open'))
      setOpen(false, true);
  });
  document.addEventListener('click', (event) => {
    if (
      nav.hasAttribute('data-open') &&
      !header?.contains(event.target as Node)
    )
      setOpen(false);
  });
  window
    .matchMedia('(min-width: 700px)')
    .addEventListener('change', () => setOpen(false));
}
