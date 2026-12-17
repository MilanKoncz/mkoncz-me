export {};

/** One list of project and section links, also available as a disclosure on narrow screens. */
const index = document.querySelector<HTMLElement>('[data-work-index]');
const button = index?.querySelector('button');
const label = index?.querySelector<HTMLElement>('[data-current]');
const entries = Array.from(
  index?.querySelectorAll<HTMLAnchorElement>('[data-index-target]') ?? [],
).flatMap((link) => {
  const target = document.getElementById(link.dataset.indexTarget ?? '');
  const title = (link.querySelector('.name') ?? link).textContent.trim();
  return target ? [{ link, target, title }] : [];
});
let current: HTMLAnchorElement | undefined;

function update(): void {
  // The last section can be too short to reach the reading line.
  const end =
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 1;
  const line = window.innerHeight * 0.4;
  const entry = end
    ? entries.at(-1)
    : (entries.findLast(
        ({ target }) => target.getBoundingClientRect().top <= line,
      ) ?? entries[0]);
  if (!entry || current === entry.link) return;
  current?.removeAttribute('aria-current');
  current = entry.link;
  current.setAttribute('aria-current', 'location');
  if (label) label.textContent = entry.title;
}

if (index && button) {
  const expanded = () => button.getAttribute('aria-expanded') === 'true';
  const close = () => button.setAttribute('aria-expanded', 'false');

  function fit(): void {
    if (!index || !expanded()) return;
    index.style.setProperty(
      '--panel-top',
      `${index.getBoundingClientRect().bottom}px`,
    );
  }

  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(!expanded()));
    fit();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded()) {
      close();
      button.focus({ preventScroll: true });
    }
  });
  document.addEventListener('click', (event) => {
    if (!expanded() || !(event.target instanceof Element)) return;
    if (!index.contains(event.target) || event.target.closest('a')) close();
  });
  document.addEventListener('focusin', (event) => {
    if (expanded() && !index.contains(event.target as Node)) close();
  });
  window.matchMedia('(min-width: 1100px)').addEventListener('change', close);

  const refresh = () => {
    fit();
    update();
  };
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  new ResizeObserver(refresh).observe(document.body);
}
