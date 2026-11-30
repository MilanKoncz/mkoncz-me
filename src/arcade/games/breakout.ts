/** Brick breaker in a 300 × 240 world, drawn at twice the size. Tougher bricks carry one inner line per extra hit. */
import {
  createGame,
  step,
  type Power,
  type State,
} from '../engines/breakout/index.ts';
import type { Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';
import { BoosterClock, Debris, removed } from './kit';

const S = 2;
const NAMES: Record<Power, string> = {
  multiball: 'Multiball',
  wide: 'Wide paddle',
  laser: 'Laser',
};

function drawPickup(
  pen: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  power: Power,
): void {
  const cx = (x + w / 2) * S;
  const cy = (y + h / 2) * S;
  pen.rect(x * S, y * S, w * S, h * S, 'accent');
  if (power === 'multiball') {
    pen.circle(cx - 5, cy, 2.5, 'accent');
    pen.circle(cx + 5, cy, 2.5, 'accent');
  } else if (power === 'wide') {
    pen.line(cx - 8, cy, cx + 8, cy, 'accent');
    pen.line(cx - 8, cy, cx - 5, cy - 3, 'accent');
    pen.line(cx + 8, cy, cx + 5, cy - 3, 'accent');
  } else {
    pen.line(cx - 4, cy + 4, cx - 4, cy - 4, 'accent');
    pen.line(cx + 4, cy + 4, cx + 4, cy - 4, 'accent');
  }
}

function session(seed: number): Session {
  const state: State = createGame({}, seed);
  const clock = new BoosterClock(NAMES);
  const debris = new Debris();
  return {
    status: state,
    step(input) {
      const before = state.bricks.slice();
      const signals = step(state, {
        left: input.held.has('left'),
        right: input.held.has('right'),
        launch:
          input.held.has('fire') ||
          input.held.has('up') ||
          input.held.has('select'),
        fire: input.held.has('fire') || input.held.has('up'),
      });
      clock.observe(signals, state.tick);
      for (const brick of removed(before, state.bricks)) {
        debris.burst(
          (brick.x + brick.width / 2) * S,
          (brick.y + brick.height / 2) * S,
          30,
          'fg',
          6,
        );
      }
      if (signals.some((s) => s.type === 'lifeLost')) {
        debris.burst(
          (state.paddle.x + state.paddle.width / 2) * S,
          state.paddle.y * S,
          40,
          'accent',
          10,
        );
      }
      debris.step();
      return signals;
    },
    draw(pen) {
      const { width, height } = state.world;
      pen.hairRect(0.5, 0.5, width * S - 1, height * S - 1);
      for (const brick of state.bricks) {
        const x = brick.x * S;
        const y = brick.y * S;
        const w = brick.width * S;
        const h = brick.height * S;
        pen.rect(x, y, w, h, brick.maxHp > 1 ? 'fg' : 'dim');
        // One inner line for every hit the brick still takes beyond the last.
        for (let i = 1; i < brick.hp; i += 1) {
          const inset = i * 3;
          pen.rect(x + inset, y + inset, w - inset * 2, h - inset * 2, 'fg');
        }
      }
      const p = state.paddle;
      const laser = state.powers.laser !== undefined;
      pen.rect(p.x * S, p.y * S, p.width * S, p.height * S, 'accent');
      if (laser) {
        pen.line(p.x * S + 4, p.y * S, p.x * S + 4, p.y * S - 6, 'accent');
        pen.line(
          (p.x + p.width) * S - 4,
          p.y * S,
          (p.x + p.width) * S - 4,
          p.y * S - 6,
          'accent',
        );
      }
      for (const bolt of state.lasers) {
        pen.line(
          (bolt.x + bolt.width / 2) * S,
          bolt.y * S,
          (bolt.x + bolt.width / 2) * S,
          (bolt.y + bolt.height) * S,
          'accent',
        );
      }
      for (const ball of state.balls) {
        pen.circle(
          ball.position.x * S,
          ball.position.y * S,
          ball.radius * S,
          ball.temporary ? 'dim' : 'fg',
        );
      }
      for (const pickup of state.pickups) {
        drawPickup(
          pen,
          pickup.x,
          pickup.y,
          pickup.width,
          pickup.height,
          pickup.power,
        );
      }
      debris.draw(pen);
    },
    settle: () => debris.step(),
    boosters: () => clock.list(state.powers, state.tick),
    caption: (touch) =>
      state.balls.some((b) => b.docked)
        ? touch
          ? 'Fire to serve.'
          : 'Space or up to serve.'
        : '',
  };
}

export const cartridge: Cartridge = {
  id: 'breakout',
  view: { width: 600, height: 480 },
  pad: 'paddle',
  keys: [
    { keys: 'Left, right', does: 'Move the paddle' },
    { keys: 'Space', does: 'Serve, fire the laser' },
    { keys: 'P', does: 'Pause' },
  ],
  touch:
    'On a touch screen, move with the arrows and serve or fire with the middle button.',
  boosters: Object.values(NAMES),
  start: (seed) => session(seed),
};
