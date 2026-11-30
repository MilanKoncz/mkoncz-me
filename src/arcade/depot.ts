/**
 * The secret area in the browser: best scores on each track, names that keep glitching between misspellings, and the cabinet with the chosen game. Each game is its own chunk,
 * loaded only when someone presses Play.
 */
import { glitch } from './glitch';
import { trackHash, tracks, type GameId } from './names';
import type { Cartridge } from './shell/types';

const cartridges: Record<GameId, () => Promise<{ cartridge: Cartridge }>> = {
  ttt: () => import('./games/boards'),
  snake: () => import('./games/crawler'),
  invaders: () => import('./games/shooter'),
  maze: () => import('./games/chase'),
  rocks: () => import('./games/rocks'),
  breakout: () => import('./games/bricks'),
};

/** Tic tac toe keeps a best score per level; the depot shows the hardest level played. */
const LEVELS = ['hard', 'medium', 'easy'] as const;

async function showBest(row: HTMLElement, id: GameId): Promise<void> {
  const { best } = await import('./shell/scores');
  const slot = row.querySelector<HTMLElement>('[data-best]');
  const value = row.querySelector<HTMLElement>('[data-best-value]');
  if (!slot || !value) return;
  let score: number | undefined;
  let level: string | undefined;
  if (id === 'ttt') {
    for (const l of LEVELS) {
      score = best(id, l);
      if (score !== undefined) {
        level = l;
        break;
      }
    }
  } else {
    score = best(id);
  }
  if (score === undefined) {
    slot.hidden = true;
    return;
  }
  value.innerHTML = score
    .toLocaleString('en-GB')
    .replace(/,/g, '<span class="sep">,</span>');
  if (level)
    value.insertAdjacentHTML(
      'beforeend',
      ` <span class="word">${level}</span>`,
    );
  slot.hidden = false;
}

let busy = false;

// The heading glitches too, more rarely than the names, and always comes back to its right spelling.
const heading = document.querySelector<HTMLElement>('[data-glitch-heading]');
if (heading) glitch(heading, [4000, 8000], true);

for (const track of tracks) {
  const row = document.querySelector<HTMLElement>(
    `[data-track="${trackHash(track.id)}"]`,
  );
  if (!row) continue;
  void showBest(row, track.id);
  const name = row.querySelector<HTMLElement>('[data-glitch]');
  if (name) glitch(name);
  const play = row.querySelector<HTMLButtonElement>('[data-play]');
  play?.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    play.setAttribute('aria-busy', 'true');
    try {
      const [{ cartridge }, { openCabinet }] = await Promise.all([
        cartridges[track.id](),
        import('./shell/cabinet'),
      ]);
      openCabinet(cartridge, track, play, () => {
        void showBest(row, track.id);
        history.replaceState(null, '', `#${trackHash(track.id)}`);
      });
    } catch {
      play.textContent = 'Try again';
    } finally {
      busy = false;
      play.removeAttribute('aria-busy');
    }
  });
}
