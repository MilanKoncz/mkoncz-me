/** Snake on a 24 × 18 grid: the body as a chain of squares, the head with a notch in the heading direction. */
import { createGame, step, type State } from '../engines/snake/index.ts';
import { blink } from '../shell/blink';
import type { Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';
import { BoosterClock, Debris, directions } from './kit';

const CELL = 20;
const NAMES = { slow: 'Slow motion', ghost: 'Ghost', double: 'Double points' };

function drawPickup(
  pen: Pen,
  x: number,
  y: number,
  power: keyof typeof NAMES,
): void {
  const c = { x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 };
  if (power === 'slow') {
    // An hourglass.
    pen.poly(
      [
        { x: c.x - 6, y: c.y - 7 },
        { x: c.x + 6, y: c.y - 7 },
        { x: c.x - 6, y: c.y + 7 },
        { x: c.x + 6, y: c.y + 7 },
      ],
      true,
      'accent',
    );
  } else if (power === 'ghost') {
    // A dashed square: a body you can pass through.
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      pen.line(
        c.x + Math.cos(a) * 7 - Math.sin(a) * 3,
        c.y + Math.sin(a) * 7 + Math.cos(a) * 3,
        c.x + Math.cos(a) * 7 + Math.sin(a) * 3,
        c.y + Math.sin(a) * 7 - Math.cos(a) * 3,
        'accent',
      );
    }
  } else {
    // Two rings: double.
    pen.circle(c.x - 3, c.y, 5, 'accent');
    pen.circle(c.x + 3, c.y, 5, 'accent');
  }
}

function session(seed: number): Session {
  const state: State = createGame({}, seed);
  const clock = new BoosterClock(NAMES);
  const debris = new Debris();
  return {
    status: state,
    step(input) {
      const signals = step(state, directions(input));
      clock.observe(signals, state.tick);
      if (signals.some((s) => s.type === 'sound' && s.cue === 'crash')) {
        const head = state.body[0];
        if (head)
          debris.burst(
            head.x * CELL + CELL / 2,
            head.y * CELL + CELL / 2,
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
      pen.hairRect(0.5, 0.5, width * CELL - 1, height * CELL - 1);
      for (let x = 1; x < width; x += 1) {
        for (let y = 1; y < height; y += 1) {
          // Survey crosses on the grid instead of full lines.
          pen.hair(x * CELL - 2, y * CELL, x * CELL + 2, y * CELL);
          pen.hair(x * CELL, y * CELL - 2, x * CELL, y * CELL + 2);
        }
      }
      if (state.food) {
        const fx = state.food.x * CELL + CELL / 2;
        const fy = state.food.y * CELL + CELL / 2;
        pen.poly([
          { x: fx, y: fy - 6 },
          { x: fx + 6, y: fy },
          { x: fx, y: fy + 6 },
          { x: fx - 6, y: fy },
        ]);
      }
      const pickup = state.pickup;
      // An uncollected pickup blinks in its last two seconds.
      if (
        pickup &&
        (pickup.disappearsAt - state.tick > 120 || blink(state.tick))
      ) {
        drawPickup(pen, pickup.position.x, pickup.position.y, pickup.power);
      }
      const ghost = state.powers.ghost !== undefined;
      const ending = (state.powers.ghost ?? 0) - state.tick < 90;
      const ink = ghost && !(ending && !blink(state.tick)) ? 'dim' : 'accent';
      state.body.forEach((cell, i) => {
        const inset = i === 0 ? 2 : 4;
        pen.rect(
          cell.x * CELL + inset,
          cell.y * CELL + inset,
          CELL - inset * 2,
          CELL - inset * 2,
          ink,
        );
        const next = state.body[i + 1];
        if (next) {
          // Couplings between the cars.
          pen.line(
            cell.x * CELL + CELL / 2,
            cell.y * CELL + CELL / 2,
            next.x * CELL + CELL / 2,
            next.y * CELL + CELL / 2,
            'dim',
          );
        }
      });
      const head = state.body[0];
      if (head) {
        const cx = head.x * CELL + CELL / 2;
        const cy = head.y * CELL + CELL / 2;
        const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[
          state.direction
        ];
        pen.line(cx, cy, cx + (d[0] ?? 0) * 6, cy + (d[1] ?? 0) * 6, 'fg');
      }
      debris.draw(pen);
    },
    settle: () => debris.step(),
    boosters: () => clock.list(state.powers, state.tick),
    caption: () =>
      state.foodsEaten === 0 && state.tick < 240
        ? 'Eat the diamonds. Walls end the run.'
        : '',
  };
}

export const cartridge: Cartridge = {
  id: 'snake',
  view: { width: 24 * CELL, height: 18 * CELL },
  pad: 'cross',
  keys: [
    { keys: 'Arrow keys', does: 'Turn' },
    { keys: 'W A S D', does: 'Turn' },
    { keys: 'P', does: 'Pause' },
  ],
  touch: 'On a touch screen, steer with the cross below the field.',
  boosters: Object.values(NAMES),
  start: (seed) => session(seed),
};
