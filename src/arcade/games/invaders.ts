/**
 * Waves march down in a 320 × 240 world, drawn at twice the size. Three craft of our own, one per row value,
 * a turret below, cover blocks that wear down, and a bonus craft that drops boosters.
 */
import {
  createGame,
  step,
  type Enemy,
  type Power,
  type State,
} from '../engines/invaders/index.ts';
import { blink } from '../shell/blink';
import type { Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';
import { BoosterClock, Debris, removed } from './kit';

const S = 2;
const NAMES: Record<Power, string> = {
  triple: 'Triple shot',
  shield: 'Shield',
  rapid: 'Rapid fire',
};

/** Our own craft: a kite (30 points), a lens (20), a wide hull (10). Legs swing once a second. */
function drawEnemy(pen: Pen, e: Enemy, tick: number): void {
  const x = e.x * S;
  const y = e.y * S;
  const w = e.width * S;
  const h = e.height * S;
  const cx = x + w / 2;
  const swing = Math.floor(tick / 30) % 2 === 0 ? 2 : -2;
  if (e.points >= 30) {
    pen.poly([
      { x: cx, y },
      { x: x + w * 0.85, y: y + h * 0.45 },
      { x: cx, y: y + h * 0.8 },
      { x: x + w * 0.15, y: y + h * 0.45 },
    ]);
    pen.line(cx - 3, y + h * 0.8, cx - 5 + swing, y + h, 'fg');
    pen.line(cx + 3, y + h * 0.8, cx + 5 + swing, y + h, 'fg');
  } else if (e.points >= 20) {
    pen.poly([
      { x: x + w * 0.1, y: y + h * 0.5 },
      { x: x + w * 0.3, y: y + h * 0.1 },
      { x: x + w * 0.7, y: y + h * 0.1 },
      { x: x + w * 0.9, y: y + h * 0.5 },
      { x: x + w * 0.7, y: y + h * 0.75 },
      { x: x + w * 0.3, y: y + h * 0.75 },
    ]);
    pen.line(x + w * 0.4, y + h * 0.45, x + w * 0.6, y + h * 0.45, 'accent');
    pen.line(x + w * 0.25, y + h * 0.75, x + w * 0.15 + swing, y + h, 'fg');
    pen.line(x + w * 0.75, y + h * 0.75, x + w * 0.85 + swing, y + h, 'fg');
  } else {
    pen.poly(
      [
        { x, y: y + h * 0.35 },
        { x: x + w * 0.2, y: y + h * 0.05 },
        { x: x + w * 0.8, y: y + h * 0.05 },
        { x: x + w, y: y + h * 0.35 },
        { x: x + w * 0.85, y: y + h * 0.7 },
        { x: x + w * 0.15, y: y + h * 0.7 },
      ],
      true,
      'dim',
    );
    for (const f of [0.25, 0.5, 0.75])
      pen.line(x + w * f, y + h * 0.7, x + w * f + swing, y + h, 'dim');
  }
}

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
  if (power === 'triple') {
    for (const dx of [-4, 0, 4])
      pen.line(cx + dx, cy - 4, cx + dx * 0.5, cy + 4, 'accent');
  } else if (power === 'shield') {
    pen.line(cx - 5, cy + 2, cx, cy - 4, 'accent');
    pen.line(cx, cy - 4, cx + 5, cy + 2, 'accent');
  } else {
    pen.poly(
      [
        { x: cx - 4, y: cy },
        { x: cx, y: cy - 4 },
        { x: cx + 4, y: cy },
      ],
      false,
      'accent',
    );
    pen.poly(
      [
        { x: cx - 4, y: cy + 4 },
        { x: cx, y: cy },
        { x: cx + 4, y: cy + 4 },
      ],
      false,
      'accent',
    );
  }
}

function session(seed: number): Session {
  const state: State = createGame({}, seed);
  const clock = new BoosterClock(NAMES);
  const debris = new Debris();
  return {
    status: state,
    step(input) {
      const before = state.enemies.slice();
      const bonus = state.bonus;
      const signals = step(state, {
        left: input.held.has('left'),
        right: input.held.has('right'),
        fire: input.held.has('fire') || input.held.has('up'),
      });
      clock.observe(signals, state.tick);
      const gone = removed(before, state.enemies);
      // A breach replaces the whole formation; only craft that were shot leave debris.
      const shot = gone.length < before.length || before.length === 1;
      if (shot) {
        for (const e of gone) {
          debris.burst(
            (e.x + e.width / 2) * S,
            (e.y + e.height / 2) * S,
            26,
            'fg',
            6,
          );
        }
      }
      if (
        bonus &&
        !state.bonus &&
        signals.some((s) => s.type === 'scoreChanged')
      ) {
        debris.burst(
          (bonus.x + bonus.width / 2) * S,
          (bonus.y + bonus.height / 2) * S,
          36,
          'accent',
          8,
        );
      }
      if (signals.some((s) => s.type === 'lifeLost')) {
        const p = state.player;
        debris.burst(
          (p.x + p.width / 2) * S,
          (p.y + p.height / 2) * S,
          44,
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
      // Ground line under the turret.
      pen.hair(0, (height - 6) * S, width * S, (height - 6) * S);
      for (const e of state.enemies) drawEnemy(pen, e, state.tick);
      for (const c of state.cover) {
        pen.rect(
          c.x * S,
          c.y * S,
          c.width * S,
          c.height * S,
          c.hp > 1 ? 'fg' : 'dim',
        );
      }
      if (state.bonus) {
        const b = state.bonus;
        const x = b.x * S;
        const y = b.y * S;
        const w = b.width * S;
        const h = b.height * S;
        pen.poly(
          [
            { x, y: y + h / 2 },
            { x: x + w * 0.2, y },
            { x: x + w * 0.8, y },
            { x: x + w, y: y + h / 2 },
            { x: x + w * 0.8, y: y + h },
            { x: x + w * 0.2, y: y + h },
          ],
          true,
          'accent',
        );
      }
      for (const shot of state.shots) {
        const x = (shot.x + shot.width / 2) * S;
        const y = shot.y * S;
        const h = shot.height * S;
        if (shot.owner === 'player') pen.line(x, y, x, y + h, 'accent');
        else
          pen.poly(
            [
              { x, y },
              { x: x + 2, y: y + h / 3 },
              { x: x - 2, y: y + (h * 2) / 3 },
              { x, y: y + h },
            ],
            false,
            'fg',
          );
      }
      for (const p of state.pickups)
        drawPickup(pen, p.x, p.y, p.width, p.height, p.power);
      const p = state.player;
      const safe = state.tick < state.invulnerableUntil;
      if (!safe || blink(state.tick)) {
        const x = p.x * S;
        const y = p.y * S;
        const w = p.width * S;
        const h = p.height * S;
        pen.poly(
          [
            { x, y: y + h },
            { x: x + w * 0.15, y: y + h * 0.45 },
            { x: x + w * 0.4, y: y + h * 0.35 },
            { x: x + w * 0.4, y },
            { x: x + w * 0.6, y },
            { x: x + w * 0.6, y: y + h * 0.35 },
            { x: x + w * 0.85, y: y + h * 0.45 },
            { x: x + w, y: y + h },
          ],
          true,
          'accent',
        );
        if (state.powers.shield !== undefined) {
          const cx = x + w / 2;
          pen.poly(
            Array.from({ length: 9 }, (_, i) => {
              const a = Math.PI + (i / 8) * Math.PI;
              return {
                x: cx + Math.cos(a) * (w * 0.9),
                y: y + h + Math.sin(a) * (h * 1.6),
              };
            }),
            false,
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
  id: 'invaders',
  view: { width: 640, height: 480 },
  pad: 'paddle',
  keys: [
    { keys: 'Left, right', does: 'Move' },
    { keys: 'Space', does: 'Fire' },
    { keys: 'P', does: 'Pause' },
  ],
  touch:
    'On a touch screen, move with the arrows and fire with the middle button.',
  boosters: Object.values(NAMES),
  start: (seed) => session(seed),
};
