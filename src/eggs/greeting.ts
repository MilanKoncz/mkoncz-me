/**
 * Plays the greeting once round: the English one stands, is erased letter by letter, German, Hungarian and Korean
 * are typed, held and erased in turn, and English is typed again and stays. The cursor stands still while
 * typing, blinks while a greeting stands, and after the round blinks a few seconds more, then stands still.
 *
 * The round plays by itself once per visit; later views of the home page keep the English greeting.
 * The line becomes a button: during the round it stops it at the end state at once (also when reached by
 * keyboard focus), after the round it plays it again. Only loaded with motion allowed. Waits while the tab
 * is hidden. Only text changes, never elements, so nothing moves.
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
  const english = versions[0];
  if (!english || versions.length < 2) return;

  const TYPE = ms('--greeting-type', 90);
  const ERASE = ms('--greeting-erase', 45);
  const HOLD = ms('--greeting-hold', 1600);
  const BLINK = ms('--greeting-blink', 3000);

  /** Shows the first count letters of a version; the rest keeps its room, hidden. */
  const show = (version: typeof english, count: number): void => {
    say.lang = version.lang;
    typed.textContent = version.chars.slice(0, count).join('');
    rest.textContent = version.chars.slice(count).join('');
  };
  const caret = (state: 'blink' | 'still'): void => {
    if (state === 'blink') root.dataset.caret = 'blink';
    else delete root.dataset.caret;
  };

  // The line becomes the button that stops or replays the round.
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stage';
  // Its name starts with the greeting that is being shown, so what you see is what it is called.
  let shown = english;
  const label = (playing: boolean): void => {
    button.setAttribute(
      'aria-label',
      `${shown.chars.join('')}. ${playing ? 'Stop the greeting' : 'Play the greeting again'}`,
    );
  };
  label(false);
  cell.replaceWith(button);
  button.append(cell);
  root.querySelector('[data-greeting-sr]')?.remove();

  let round = 0;
  let running = false;
  let blinkTimer = 0;

  /** The end state: English, cursor still. */
  const end = (): void => {
    round += 1;
    running = false;
    shown = english;
    label(false);
    window.clearTimeout(blinkTimer);
    show(english, english.chars.length);
    caret('still');
  };

  const play = async (firstHold: number): Promise<void> => {
    round += 1;
    const id = round;
    running = true;
    label(true);
    window.clearTimeout(blinkTimer);
    const step = async (time: number): Promise<void> => {
      await wait(time);
      if (id !== round) throw new Stopped();
    };
    try {
      let current = english;
      caret('blink');
      await step(firstHold);
      for (const next of [...versions.slice(1), english]) {
        caret('still');
        for (let n = current.chars.length - 1; n >= 0; n -= 1) {
          await step(ERASE);
          show(current, n);
        }
        show(next, 0);
        for (let n = 1; n <= next.chars.length; n += 1) {
          await step(TYPE);
          show(next, n);
        }
        current = next;
        shown = next;
        label(true);
        caret('blink');
        if (next !== english) await step(HOLD);
      }
      running = false;
      label(false);
      blinkTimer = window.setTimeout(() => caret('still'), BLINK);
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
    }
  };

  button.addEventListener('click', () => {
    if (running) end();
    else void play(0);
  });
  // Reached by keyboard: the animation goes to its end at once. A click focuses too; that one is handled above.
  button.addEventListener('focus', () => {
    if (running && button.matches(':focus-visible')) end();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
    'change',
    (event) => {
      if (event.matches) end();
    },
  );

  // Once per visit. English has stood since the page loaded; it stands the usual time in all.
  let seen = false;
  try {
    seen = sessionStorage.getItem('greeted') !== null;
    sessionStorage.setItem('greeted', '1');
  } catch {
    // No storage: play it.
  }
  if (!seen) void play(Math.max(0, HOLD - performance.now()));
}
