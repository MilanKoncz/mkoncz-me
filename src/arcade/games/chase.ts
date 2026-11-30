/**
 * Maze chase on an original 21 × 15 plan. Walls are drawn as contours between wall and corridor.
 * The player is a direction arrow; the four chasers are a triangle, a diamond, a square and a star.
 * The engine moves in whole tiles; the drawing glides between them.
 */
import {
  createGame,
  step,
  type Chaser,
  type ChaserKind,
  type State,
} from '../engines/maze/index.ts';
import type { Vec } from '../engines/shared/index.ts';
import { blink } from '../shell/blink';
import type { Ink, Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';
import { BoosterClock, Debris, directions } from './kit';

const T = 28;
const NAMES = { energy: 'Chasers weak', speed: 'Speed', freeze: 'Freeze' };

interface Glide {
  from: Vec;
  to: Vec;
  at: number;
  ticks: number;
}

const glideTo = (g: Glide, to: Vec, at: number, ticks: number): void => {
  // A jump through the tunnel is not glided.
  const far = Math.abs(to.x - g.to.x) + Math.abs(to.y - g.to.y) > 1.5;
  g.from = far ? { ...to } : { ...g.to };
  g.to = { ...to };
  g.at = at;
  g.ticks = Math.max(1, ticks);
};

const glidePoint = (g: Glide, tick: number): Vec => {
  const t = Math.min(1, (tick - g.at) / g.ticks);
  return {
    x: (g.from.x + (g.to.x - g.from.x) * t) * T,
    y: (g.from.y + (g.to.y - g.from.y) * t) * T,
  };
};

function contours(state: State): [number, number, number, number][] {
  const { width, height } = state.world;
  const wall = new Set<number>();
  for (const w of state.walls) {
    for (let y = Math.floor(w.y); y < Math.ceil(w.y + w.height); y += 1) {
      for (let x = Math.floor(w.x); x < Math.ceil(w.x + w.width); x += 1)
        wall.add(y * width + x);
    }
  }
  const isWall = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= width || y >= height
      ? true
      : wall.has(y * width + x);
  const out: [number, number, number, number][] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isWall(x, y)) continue;
      if (!isWall(x, y - 1)) out.push([x, y, x + 1, y]);
      if (!isWall(x, y + 1)) out.push([x, y + 1, x + 1, y + 1]);
      if (!isWall(x - 1, y) && x > 0) out.push([x, y, x, y + 1]);
      if (!isWall(x + 1, y) && x < width - 1)
        out.push([x + 1, y, x + 1, y + 1]);
    }
  }
  return out;
}

function drawChaser(
  pen: Pen,
  kind: ChaserKind,
  x: number,
  y: number,
  r: number,
  ink: Ink,
): void {
  if (kind === 'direct') pen.ngon(x, y, r, 3, -Math.PI / 2, ink);
  else if (kind === 'ambush') pen.ngon(x, y, r, 4, 0, ink);
  else if (kind === 'patrol') pen.ngon(x, y, r * 0.95, 4, Math.PI / 4, ink);
  else {
    const points: Vec[] = [];
    for (let i = 0; i < 8; i += 1) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      points.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    pen.poly(points, true, ink);
  }
}

function session(seed: number): Session {
  const state: State = createGame({}, seed);
  const clock = new BoosterClock(NAMES);
  const debris = new Debris();
  let walls = contours(state);
  const player: Glide = {
    from: { ...state.player.position },
    to: { ...state.player.position },
    at: 0,
    ticks: 1,
  };
  const chasers = new Map<ChaserKind, Glide>();
  const track = (c: Chaser): Glide => {
    let g = chasers.get(c.kind);
    if (!g) {
      g = { from: { ...c.position }, to: { ...c.position }, at: 0, ticks: 1 };
      chasers.set(c.kind, g);
    }
    return g;
  };
  state.chasers.forEach(track);

  return {
    status: state,
    step(input) {
      const level = state.level;
      const signals = step(state, directions(input));
      clock.observe(signals, state.tick);
      if (state.level !== level) walls = contours(state);
      const p = state.player.position;
      if (p.x !== player.to.x || p.y !== player.to.y) {
        // Moves fall on whole ticks: glide until the tick of the next move, so the figure never stands still a frame.
        glideTo(
          player,
          p,
          state.tick,
          Math.ceil(state.playerMoveAt) - state.tick,
        );
      }
      for (const c of state.chasers) {
        const g = track(c);
        if (c.position.x !== g.to.x || c.position.y !== g.to.y) {
          glideTo(
            g,
            c.position,
            state.tick,
            Math.ceil(state.chaserMoveAt) - state.tick,
          );
        }
      }
      if (signals.some((s) => s.type === 'lifeLost')) {
        debris.burst(player.to.x * T, player.to.y * T, 50, 'accent', 10);
      }
      if (signals.some((s) => s.type === 'sound' && s.cue === 'chaser')) {
        debris.burst(player.to.x * T, player.to.y * T, 34, 'fg', 6);
      }
      debris.step();
      return signals;
    },
    draw(pen) {
      for (const [x1, y1, x2, y2] of walls)
        pen.line(x1 * T, y1 * T, x2 * T, y2 * T, 'dim');
      for (const pellet of state.pellets) {
        const x = pellet.position.x * T;
        const y = pellet.position.y * T;
        if (pellet.energy) pen.circle(x, y, pellet.radius * T, 'accent');
        else pen.rect(x - 1.5, y - 1.5, 3, 3, 'fg');
      }
      for (const pickup of state.pickups) {
        if (pickup.disappearsAt - state.tick < 120 && !blink(state.tick))
          continue;
        const x = pickup.position.x * T;
        const y = pickup.position.y * T;
        if (pickup.power === 'speed') {
          pen.poly(
            [
              { x: x - 7, y: y - 6 },
              { x: x - 1, y },
              { x: x - 7, y: y + 6 },
            ],
            false,
            'accent',
          );
          pen.poly(
            [
              { x: x + 1, y: y - 6 },
              { x: x + 7, y },
              { x: x + 1, y: y + 6 },
            ],
            false,
            'accent',
          );
        } else {
          for (let i = 0; i < 3; i += 1) {
            const a = (i / 3) * Math.PI;
            pen.line(
              x - Math.cos(a) * 7,
              y - Math.sin(a) * 7,
              x + Math.cos(a) * 7,
              y + Math.sin(a) * 7,
              'accent',
            );
          }
        }
      }
      const weak = state.powers.energy !== undefined;
      const fading = weak && (state.powers.energy ?? 0) - state.tick < 120;
      const frozen = state.powers.freeze !== undefined;
      for (const c of state.chasers) {
        const at = glidePoint(track(c), state.tick);
        const returning = c.respawnAt > state.tick;
        const r = c.radius * T * (returning ? 0.5 : 1);
        let ink: Ink = 'fg';
        if (returning) ink = 'dim';
        else if (weak) ink = fading && blink(state.tick) ? 'fg' : 'dim';
        drawChaser(pen, c.kind, at.x, at.y, r, ink);
        if (frozen && !returning)
          pen.line(at.x - r, at.y + r + 3, at.x + r, at.y + r + 3, 'accent');
      }
      const safe = state.tick < state.invulnerableUntil;
      if (!safe || blink(state.tick)) {
        const at = glidePoint(player, state.tick);
        const angle = {
          up: -Math.PI / 2,
          down: Math.PI / 2,
          left: Math.PI,
          right: 0,
        }[state.player.direction ?? 'up'];
        const r = state.player.radius * T;
        const pt = (a: number, d: number): Vec => ({
          x: at.x + Math.cos(angle + a) * d,
          y: at.y + Math.sin(angle + a) * d,
        });
        // A direction arrow, like a sign on the route.
        pen.poly(
          [pt(0, r * 1.1), pt(2.4, r), pt(Math.PI, r * 0.35), pt(-2.4, r)],
          true,
          'accent',
        );
      }
      debris.draw(pen);
    },
    settle: () => debris.step(),
    boosters: () => clock.list(state.powers, state.tick),
  };
}

export const cartridge: Cartridge = {
  id: 'maze',
  view: { width: 21 * T, height: 15 * T },
  pad: 'cross',
  keys: [
    { keys: 'Arrow keys', does: 'Turn at the next corner' },
    { keys: 'W A S D', does: 'Turn' },
    { keys: 'P', does: 'Pause' },
  ],
  touch: 'Steer with the cross.',
  boosters: Object.values(NAMES),
  start: (seed) => session(seed),
};
