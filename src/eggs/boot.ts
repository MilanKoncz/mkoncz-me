/**
 * The way into the small surprises: listens for the terminal key and the Konami code,
 * and once the page is idle writes a note to the console and starts the greeting.
 * Everything else loads on demand.
 */

/** ↑ ↑ ↓ ↓ ← → ← → B A */
const KONAMI = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
];

let progress = 0;

const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest('input, textarea, select, dialog') !== null);

/** The backtick, or the key in its place (the circumflex key on a German keyboard, where ` is a dead key). */
const terminalKey = (event: KeyboardEvent): boolean =>
  !event.ctrlKey &&
  !event.altKey &&
  !event.metaKey &&
  (event.key === '`' || (event.code === 'Backquote' && !event.shiftKey));

export function openTerminal(): void {
  void import('./terminal').then((m) => m.open());
}

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || typing(event.target)) return;
  if (terminalKey(event)) {
    event.preventDefault();
    progress = 0;
    openTerminal();
    return;
  }
  if (window.location.pathname === '/secret/') return;
  // B and A by key position too, so a Korean keyboard layout (ㅠ, ㅁ) works.
  const key =
    event.code === 'KeyB'
      ? 'b'
      : event.code === 'KeyA'
        ? 'a'
        : event.key.toLowerCase();
  // A third ↑ keeps the first two: "↑ ↑ ↑ ↓" still counts as the start.
  if (key === KONAMI[progress]) progress += 1;
  else if (key === KONAMI[0]) progress = progress === 2 ? 2 : 1;
  else progress = 0;
  if (progress === KONAMI.length) {
    progress = 0;
    void import('./konami').then((m) => m.leave());
  }
});

document
  .querySelectorAll<HTMLButtonElement>('[data-terminal]')
  .forEach((button) => {
    button.addEventListener('click', openTerminal);
  });

// A terminal command led here: open it again, where it left off.
try {
  const saved = sessionStorage.getItem('terminal');
  if (saved && (JSON.parse(saved) as { open?: boolean }).open) {
    // Wait for the page change to finish its cross-fade; a dialog opened during it would cut it short.
    let done = false;
    const reopen = (): void => {
      if (done) return;
      done = true;
      openTerminal();
    };
    addEventListener(
      'pagereveal',
      (event) => {
        const transition = (
          event as Event & { viewTransition?: { finished: Promise<void> } }
        ).viewTransition;
        // A skipped cross-fade rejects; open either way.
        if (transition) void transition.finished.then(reopen, reopen);
        else reopen();
      },
      { once: true },
    );
    // If the page was revealed before this ran, or the browser has no such event.
    setTimeout(reopen, 600);
  }
} catch {
  // No storage, no carry-over.
}

function idle(): void {
  void import('./console').then((m) => m.greet());
  if (
    document.querySelector('[data-greeting]') &&
    matchMedia('(prefers-reduced-motion: no-preference)').matches
  ) {
    void import('./greeting').then((m) => m.start());
  }
}

const later = (): void => {
  if ('requestIdleCallback' in window)
    requestIdleCallback(idle, { timeout: 3000 });
  else setTimeout(idle, 1500);
};

if (document.readyState === 'complete') later();
else addEventListener('load', later, { once: true });
