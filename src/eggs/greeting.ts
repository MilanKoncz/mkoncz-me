/**
 * Plays the greeting in a loop: the first one (in the visitor's language, set by Greeting.astro) stands, is
 * erased letter by letter, and the others are typed, held and erased in turn, in random order: each round
 * of all four is shuffled anew, and the same greeting never comes twice in a row. For as long as the page
 * is open.
 * The cursor stands still while typing and blinks while a greeting stands.
 *
 * The line becomes a button that pauses and resumes the loop (WCAG 2.2.2). Paused, the greeting on screen
 * is written out in full and the cursor stands still. Keyboard focus pauses at once, as focus sets every
 * animation to its end. On focus or hover a small hint under the line says what a press does ("Pause",
 * "Play"); the button's name says the same to screen readers.
 * Only loaded with motion allowed; reduced motion switched on later pauses on the first greeting. Waits while the
 * tab is hidden. Only text changes, never elements, so nothing moves.
 */

const ms = (name: string, fallback: number): number => {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed)) return fallback;
  return value.endsWith('ms') ? parsed : parsed * 1000;
};

/** Resolves after the given time, counted while the tab is visible. */
const wait = (time: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(() => {
      if (!document.hidden) {
        resolve();
        return;
      }
      document.addEventListener('visibilitychange', () => resolve(), {
        once: true,
      });
    }, time);
  });

class Stopped extends Error {}

export async function start(): Promise<void> {
  const root = document.querySelector<HTMLElement>('[data-greeting]');
  const cell = root?.querySelector<HTMLElement>('[data-greeting-cell]');
  const say = root?.querySelector<HTMLElement>('[data-say]');
  const typed = say?.querySelector<HTMLElement>('[data-typed]');
  const rest = say?.querySelector<HTMLElement>('[data-rest]');
  if (!root || !cell || !say || !typed || !rest) return;

  const versions = Array.from(
    root.querySelectorAll<HTMLElement>('[data-ghost]'),
    (ghost) => ({ lang: ghost.lang, chars: Array.from(ghost.textContent) }),
  );
  const first = versions[0];
  if (!first || versions.length < 2) return;

  const TYPE = ms('--greeting-type', 90);
  const ERASE = ms('--greeting-erase', 45);
  const HOLD = ms('--greeting-hold', 1600);

  /** Shows the first count letters of a version; the rest keeps its room, hidden. */
  const show = (version: typeof first, count: number): void => {
    say.lang = version.lang;
    typed.textContent = version.chars.slice(0, count).join('');
    rest.textContent = version.chars.slice(count).join('');
  };
  const caret = (state: 'blink' | 'still'): void => {
    if (state === 'blink') root.dataset.caret = 'blink';
    else delete root.dataset.caret;
  };

  // The line becomes the button that pauses or resumes the loop.
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stage';
  const hint = document.createElement('span');
  hint.className = 'stage-hint';
  hint.setAttribute('aria-hidden', 'true');
  cell.replaceWith(button);
  button.append(cell, hint);
  root.querySelector('[data-greeting-sr]')?.remove();

  /** Index of the version on screen. */
  let at = 0;
  /** The greetings still to come in this round, shuffled; a new round never starts with the one on screen. */
  let bag: number[] = [];
  const pick = (): number => {
    if (!bag.length) {
      bag = versions.map((_, i) => i).filter((i) => i !== at);
      for (let i = bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j] ?? 0, bag[i] ?? 0];
      }
    }
    return bag.shift() ?? 0;
  };
  let round = 0;
  let running = false;

  // Its name starts with the greeting that is shown, so what you see is what it is called.
  const label = (): void => {
    const current = versions[at] ?? first;
    button.setAttribute(
      'aria-label',
      `${current.chars.join('')}. ${running ? 'Pause the greeting' : 'Play the greeting'}`,
    );
    hint.textContent = running ? 'Pause' : 'Play';
  };

  /** Paused: the current greeting written out in full, the cursor still. */
  const pause = (): void => {
    round += 1;
    running = false;
    const current = versions[at] ?? first;
    show(current, current.chars.length);
    caret('still');
    label();
  };

  const play = async (firstHold: number): Promise<void> => {
    round += 1;
    const id = round;
    running = true;
    label();
    const step = async (time: number): Promise<void> => {
      await wait(time);
      if (id !== round) throw new Stopped();
    };
    try {
      caret('blink');
      await step(firstHold);
      for (;;) {
        const current = versions[at] ?? first;
        const nextAt = pick();
        const next = versions[nextAt] ?? first;
        caret('still');
        for (let n = current.chars.length - 1; n >= 0; n -= 1) {
          await step(ERASE);
          show(current, n);
        }
        at = nextAt;
        show(next, 0);
        label();
        for (let n = 1; n <= next.chars.length; n += 1) {
          await step(TYPE);
          show(next, n);
        }
        caret('blink');
        await step(HOLD);
      }
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
    }
  };

  button.addEventListener('click', () => {
    if (running) pause();
    else void play(HOLD / 2);
  });
  // Reached by keyboard: the animation stops at once. A click focuses too; that one is handled above.
  button.addEventListener('focus', () => {
    if (running && button.matches(':focus-visible')) pause();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
    'change',
    (event) => {
      if (!event.matches) return;
      at = 0;
      pause();
    },
  );

  // The first greeting has stood since the page loaded; it stands the usual time in all.
  void play(Math.max(0, HOLD - performance.now()));
}
