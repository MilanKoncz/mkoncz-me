/**
 * Rocks in a 360 × 260 world, drawn at twice the size, wrapping at every edge.
 * The ship is a swept-wing dart of our own, the saucer a long rhombus with a ring on top.
 * Kept calm: few, short shards when something breaks and a short, steady exhaust.
 */
import {
  createGame,
  step,
  type Power,
  type Rock,
  type State,
} from '../engines/rocks/index.ts';
import type { Vec } from '../engines/shared/index.ts';
import { blink } from '../shell/blink';
import type { Ink, Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';
import { BoosterClock, Debris, removed } from './kit';

const S = 2;
const NAMES: Record<Power, string> = {
  shield: 'Shield',
  spread: 'Spread shot',
};

/** The ship: a slim hull with swept wings and a notched tail, nose along +x before rotation. */
const ARROW: readonly Vec[] = [
  { x: 13, y: 0 },
  { x: 0, y: -2.5 },
  { x: -7, y: -9 },
  { x: -5, y: -2.5 },
  { x: -9, y: -1.5 },
  { x: -7, y: 0 },
  { x: -9, y: 1.5 },
  { x: -5, y: 2.5 },
  { x: -7, y: 9 },
  { x: 0, y: 2.5 },
];

const turn = (points: readonly Vec[], at: Vec, angle: number, k = 1): Vec[] =>
  points.map((p) => ({
    x: (at.x + (p.x * Math.cos(angle) - p.y * Math.sin(angle)) * k) * S,
    y: (at.y + (p.x * Math.sin(angle) + p.y * Math.cos(angle)) * k) * S,
  }));

/** Draws a shape and, near an edge, its copy on the other side, so wrapping looks seamless. */
function wrapped(
  state: State,
  at: Vec,
  radius: number,
  draw: (dx: number, dy: number) => void,
): void {
  const { width, height } = state.world;
  const xs = [0];
  const ys = [0];
  if (at.x < radius) xs.push(width);
  if (at.x > width - radius) xs.push(-width);
  if (at.y < radius) ys.push(height);
  if (at.y > height - radius) ys.push(-height);
  for (const dx of xs) for (const dy of ys) draw(dx * S, dy * S);
}

function drawRock(pen: Pen, state: State, rock: Rock): void {
  const ink: Ink = rock.size === 'small' ? 'fg' : 'dim';
  wrapped(state, rock.position, rock.radius, (dx, dy) => {
    pen.poly(
      rock.vertices.map((v) => ({ x: v.x * S + dx, y: v.y * S + dy })),
      true,
      ink,
    );
  });
}

function session(seed: number): Session {
  const state: State = createGame({}, seed);
  const clock = new BoosterClock(NAMES);
  const debris = new Debris();
  let thrust = false;
  return {
    status: state,
    step(input) {
      const before = state.rocks.slice();
      const saucer = state.saucer;
      const from = { ...state.ship.position };
      thrust = input.held.has('up');
      const signals = step(state, {
        left: input.held.has('left'),
        right: input.held.has('right'),
        thrust: input.held.has('up'),
        fire: input.held.has('fire'),
        hyperspace: input.held.has('jump') || input.held.has('down'),
      });
      clock.observe(signals, state.tick);
      for (const rock of removed(before, state.rocks)) {
        debris.burst(
          rock.position.x * S,
          rock.position.y * S,
          rock.radius * S * 1.2,
          'fg',
          rock.size === 'large' ? 5 : 3,
        );
      }
      if (
        saucer &&
        !state.saucer &&
        signals.some((s) => s.type === 'scoreChanged')
      ) {
        debris.burst(
          saucer.position.x * S,
          saucer.position.y * S,
          30,
          'accent',
          5,
        );
      }
      if (signals.some((s) => s.type === 'sound' && s.cue === 'jump')) {
        debris.burst(from.x * S, from.y * S, 18, 'accent', 3);
      }
      if (signals.some((s) => s.type === 'lifeLost')) {
        debris.burst(from.x * S, from.y * S, 38, 'accent', 6);
      }
      debris.step();
      return signals;
    },
    draw(pen) {
      const { width, height } = state.world;
      pen.hairRect(0.5, 0.5, width * S - 1, height * S - 1);
      for (const rock of state.rocks) drawRock(pen, state, rock);
      if (state.saucer) {
        const { x, y } = state.saucer.position;
        const cx = x * S;
        const cy = y * S;
        pen.poly(
          [
            { x: cx - 26, y: cy },
            { x: cx, y: cy - 8 },
            { x: cx + 26, y: cy },
            { x: cx, y: cy + 8 },
          ],
          true,
          'accent',
        );
        pen.circle(cx, cy - 11, 4, 'accent');
      }
      for (const shot of state.shots) {
        const x = shot.position.x * S;
        const y = shot.position.y * S;
        if (shot.owner === 'player') {
          const v = shot.velocity;
          const len = Math.hypot(v.x, v.y) || 1;
          pen.line(x, y, x - (v.x / len) * 5, y - (v.y / len) * 5, 'accent');
        } else {
          pen.ngon(x, y, 3, 4, 0, 'fg');
        }
      }
      for (const pickup of state.pickups) {
        if (pickup.disappearsAt - state.tick < 120 && !blink(state.tick))
          continue;
        const x = pickup.position.x * S;
        const y = pickup.position.y * S;
        pen.circle(x, y, pickup.radius * S, 'accent');
        if (pickup.power === 'shield')
          pen.circle(x, y, pickup.radius * S * 0.5, 'accent');
        else
          for (const a of [-0.5, 0, 0.5])
            pen.line(
              x,
              y + 4,
              x + Math.sin(a) * 7,
              y + 4 - Math.cos(a) * 9,
              'accent',
            );
      }
      const ship = state.ship;
      const safe = state.tick < state.invulnerableUntil;
      if (!state.gameOver && (!safe || blink(state.tick))) {
        wrapped(state, ship.position, ship.radius + 6, (dx, dy) => {
          pen.poly(
            turn(ARROW, ship.position, ship.angle).map((p) => ({
              x: p.x + dx,
              y: p.y + dy,
            })),
            true,
            'fg',
          );
        });
        if (thrust) {
          const tail = turn(
            [
              { x: -10, y: -1.5 },
              { x: -14, y: 0 },
              { x: -10, y: 1.5 },
            ],
            ship.position,
            ship.angle,
          );
          pen.poly(tail, false, 'accent');
        }
        if (state.powers.shield !== undefined) {
          const ending = (state.powers.shield ?? 0) - state.tick < 120;
          if (!ending || blink(state.tick))
            pen.circle(
              ship.position.x * S,
              ship.position.y * S,
              (ship.radius + 7) * S,
              'accent',
            );
        }
      }
      debris.draw(pen);
    },
    settle: () => debris.step(),
    boosters: () => clock.list(state.powers, state.tick),
  };
}

export const cartridge: Cartridge = {
  id: 'rocks',
  view: { width: 720, height: 520 },
  pad: 'ship',
  keys: [
    { keys: 'Left, right', does: 'Turn' },
    { keys: 'Up', does: 'Thrust' },
    { keys: 'Space', does: 'Fire' },
    { keys: 'Shift or down', does: 'Jump through hyperspace, with a risk' },
    { keys: 'P', does: 'Pause' },
  ],
  touch:
    'Turn and jump with the buttons on the left, thrust and fire on the right.',
  boosters: Object.values(NAMES),
  start: (seed) => session(seed),
};
