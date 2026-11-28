/**
 * Direction B, Board: stones travel across the board in whole cells and lock into place.
 * Stepped movement, one step per cell; opacity fades separately so no ghost stones appear.
 * Transform and opacity only. Opacity, not visibility, so links in a waiting stone stay reachable;
 * a stone that receives focus is placed at once.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const tokens = getComputedStyle(root);
const num = (name: string): number =>
  Number.parseFloat(tokens.getPropertyValue(name)) || 0;

const STEP = num('--b-step');
const FADE = num('--b-fade');
const TRAVEL = num('--b-travel');
const STAGGER = num('--b-stagger');
const SETTLE = num('--b-settle');

/** Stones up to this many cells get the short press when they lock; larger ones would blur their text. */
const PRESS_MAX_CELLS = 16;

const phone = window.matchMedia('(max-width: 699px)');

function cellOf(board: HTMLElement): number {
  const cols =
    Number.parseInt(
      getComputedStyle(board.parentElement ?? board).getPropertyValue('--cols'),
      10,
    ) || 8;
  return board.getBoundingClientRect().width / cols;
}

/** Direction a stone comes from: alternate left, below, right, below. */
const FROM: readonly [number, number][] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, 1],
];

function travel(
  stones: HTMLElement[],
  cell: number,
  steps: number,
  offset = 0,
): gsap.core.Timeline {
  const tl = gsap.timeline();
  stones
    .filter((stone) => stone.dataset.placed !== 'true')
    .forEach((stone, i) => {
      const [dx, dy] = FROM[(i + offset) % FROM.length] ?? [0, 1];
      const at = i * STAGGER;
      tl.fromTo(
        stone,
        { x: dx * steps * cell, y: dy * steps * cell },
        {
          x: 0,
          y: 0,
          duration: STEP * steps,
          ease: `steps(${steps})`,
          immediateRender: true,
        },
        at,
      );
      tl.fromTo(
        stone,
        { opacity: 0 },
        { opacity: 1, duration: FADE, ease: 'none', immediateRender: true },
        at,
      );

      const rect = stone.getBoundingClientRect();
      if ((rect.width * rect.height) / (cell * cell) <= PRESS_MAX_CELLS) {
        tl.to(
          stone,
          {
            scale: 0.97,
            duration: SETTLE / 2,
            yoyo: true,
            repeat: 1,
            ease: 'power2.inOut',
          },
          at + STEP * steps,
        );
      }
    });
  return tl;
}

/** A stone that receives keyboard focus is placed immediately. */
function placeOnFocus(stones: HTMLElement[]): void {
  stones.forEach((stone) => {
    stone.addEventListener('focusin', () => {
      stone.dataset.placed = 'true';
      gsap.killTweensOf(stone);
      gsap.set(stone, { x: 0, y: 0, scale: 1, opacity: 1 });
    });
  });
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const steps = (): number => (phone.matches ? Math.min(2, TRAVEL) : TRAVEL);

  // Opening: the name is already in place, the other stones arrive around it.
  const heroBoard = document.querySelector<HTMLElement>(
    '.zone-hero [data-b-board]',
  );
  if (heroBoard) {
    const stones = gsap.utils
      .toArray<HTMLElement>(heroBoard.querySelectorAll('[data-b-stone]'))
      .slice(1);
    placeOnFocus(stones);
    travel(stones, cellOf(heroBoard), steps()).delay(0.2);
  }

  // Every other board: shorter moves, one cell less, once the board scrolls into view.
  gsap.utils
    .toArray<HTMLElement>('.zone:not(.zone-hero) [data-b-board]')
    .forEach((board) => {
      const stones = gsap.utils.toArray<HTMLElement>(
        board.querySelectorAll('[data-b-stone]'),
      );
      gsap.set(stones, { opacity: 0 });
      placeOnFocus(stones);
      ScrollTrigger.create({
        trigger: board,
        start: 'top 82%',
        once: true,
        onEnter: () => {
          travel(stones, cellOf(board), Math.max(1, steps() - 1), 1);
        },
      });
    });

  root.classList.add('b-ready');
  return () => root.classList.remove('b-ready');
});

document.fonts.ready.then(() => ScrollTrigger.refresh());
