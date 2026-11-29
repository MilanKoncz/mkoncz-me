import { aabbsOverlap, clamp, randomIndex } from '../shared/index.ts';
import type {
  Aabb,
  GameEvent,
  GameState,
  HorizontalActions,
  PowerTimers,
} from '../shared/index.ts';
import {
  activate,
  beginTick,
  consume,
  expire,
  initialState,
  loseLife,
  nextLevel,
  score,
} from '../shared/runtime.ts';

/** This engine uses a fixed 320×240 world and three lives. */
export type Options = Record<string, never>;

/** Hold left or right to move and fire to shoot whenever the weapon is ready. */
export interface Actions extends HorizontalActions {
  fire?: boolean;
}

export type Power = 'triple' | 'shield' | 'rapid';
export interface Enemy extends Aabb {
  points: number;
}
export interface Cover extends Aabb {
  hp: number;
}
export interface Shot extends Aabb {
  vx: number;
  vy: number;
  owner: 'player' | 'enemy';
}
export interface Bonus extends Aabb {
  vx: number;
}
export interface Pickup extends Aabb {
  power: Power;
}

/** All rectangles use top-left world coordinates. invulnerableUntil is the respawn grace cutoff. */
export interface State extends GameState {
  player: Aabb;
  enemies: Enemy[];
  cover: Cover[];
  shots: Shot[];
  bonus: Bonus | null;
  pickups: Pickup[];
  powers: PowerTimers<Power>;
  marchDirection: -1 | 1;
  fireAt: number;
  enemyFireAt: number;
  bonusAt: number;
  invulnerableUntil: number;
}

export type Event = GameEvent<
  Power,
  'shoot' | 'enemyShoot' | 'hit' | 'bonus' | 'pickup' | 'shield' | 'crash'
>;

const LAYOUTS = [
  ['..11..11..', '.22222222.', '333.33.333', '.33333333.'],
  ['1...11...1', '22..22..22', '.22222222.', '..333333..', '...3333...'],
  ['...1111...', '.22.22.22.', '2222222222', '33..33..33', '.33333333.'],
];
const POWERS: readonly Power[] = ['triple', 'shield', 'rapid'];

function resetPlayer(state: State): void {
  state.player = {
    x: (state.world.width - 14) / 2,
    y: state.world.height - 18,
    width: 14,
    height: 9,
  };
  state.fireAt = state.tick;
}

function wave(state: State): void {
  const layout = LAYOUTS[(state.level - 1) % LAYOUTS.length]!;
  state.enemies = layout.flatMap((row, y) =>
    Array.from(row).flatMap((symbol, x) =>
      symbol === '.'
        ? []
        : [
            {
              x: 56 + x * 21,
              y: 34 + y * 15,
              width: 12,
              height: 8,
              points: 40 - 10 * Number(symbol),
            },
          ],
    ),
  );
  state.cover = [52, 118, 184, 250].flatMap((x) => [
    { x: x + 6, y: 188, width: 12, height: 6, hp: 2 },
    { x, y: 194, width: 6, height: 12, hp: 2 },
    { x: x + 18, y: 194, width: 6, height: 12, hp: 2 },
  ]);
  state.shots = [];
  state.pickups = [];
  state.bonus = null;
  state.marchDirection = 1;
  state.enemyFireAt = state.tick + 58;
  state.bonusAt = state.tick + 360 + randomIndex(state.rng, 241);
}

/** Creates the first formation, four cover clusters, and a centered player. */
export function createGame(options: Options = {}, seed = 0): State {
  void options;
  const state: State = {
    ...initialState({ width: 320, height: 240 }, seed, 3),
    player: { x: 0, y: 0, width: 0, height: 0 },
    enemies: [],
    cover: [],
    shots: [],
    bonus: null,
    pickups: [],
    powers: {},
    marchDirection: 1,
    fireAt: 0,
    enemyFireAt: 0,
    bonusAt: 0,
    invulnerableUntil: 0,
  };
  resetPlayer(state);
  wave(state);
  return state;
}

function fire(state: State, actions: Actions, events: Event[]): void {
  if (actions.fire && state.tick >= state.fireAt) {
    const velocities =
      state.powers.triple === undefined ? [0] : [-1.45, 0, 1.45];
    for (const vx of velocities) {
      state.shots.push({
        x: state.player.x + state.player.width / 2 - 1,
        y: state.player.y - 5,
        width: 2,
        height: 5,
        vx,
        vy: -4.8,
        owner: 'player',
      });
    }
    state.fireAt = state.tick + (state.powers.rapid === undefined ? 18 : 6);
    events.push({ type: 'sound', cue: 'shoot' });
  }
  if (state.tick >= state.enemyFireAt && state.enemies.length > 0) {
    const front = new Map<number, Enemy>();
    for (const enemy of state.enemies) {
      const lower = front.get(enemy.x);
      if (!lower || lower.y < enemy.y) front.set(enemy.x, enemy);
    }
    const enemy = [...front.values()][randomIndex(state.rng, front.size)]!;
    state.shots.push({
      x: enemy.x + enemy.width / 2 - 1,
      y: enemy.y + enemy.height,
      width: 2,
      height: 5,
      vx: 0,
      vy: Math.min(3.8, 1.8 + 0.13 * state.level),
      owner: 'enemy',
    });
    state.enemyFireAt =
      state.tick +
      Math.max(17, 64 - 5 * state.level) +
      randomIndex(state.rng, 18);
    events.push({ type: 'sound', cue: 'enemyShoot' });
  }
}

function march(state: State): void {
  const dx =
    state.marchDirection *
    Math.min(2.7, 0.26 + 0.07 * state.level + 4 / (state.enemies.length + 3));
  const edge = state.enemies.some(
    (enemy) =>
      enemy.x + dx < 7 || enemy.x + enemy.width + dx > state.world.width - 7,
  );
  if (edge) state.marchDirection = state.marchDirection === 1 ? -1 : 1;
  for (const enemy of state.enemies) {
    if (edge) enemy.y += Math.min(15, 8 + state.level);
    else enemy.x += dx;
  }
  state.cover = state.cover.filter(
    (cover) => !state.enemies.some((enemy) => aabbsOverlap(enemy, cover)),
  );
}

function hitPlayer(state: State, events: Event[], invasion: boolean): boolean {
  if (!invasion && state.tick < state.invulnerableUntil) return false;
  if (!invasion && consume(state.powers, events, 'shield')) {
    events.push({ type: 'sound', cue: 'shield' });
    return false;
  }
  events.push({ type: 'sound', cue: 'crash' });
  loseLife(state, events);
  if (!state.gameOver) {
    resetPlayer(state);
    state.invulnerableUntil = state.tick + 120;
    if (invasion) wave(state);
  }
  return true;
}

function moveShots(state: State, events: Event[]): void {
  const remaining: Shot[] = [];
  for (const shot of state.shots) {
    shot.x += shot.vx;
    shot.y += shot.vy;
    if (
      shot.x + shot.width < 0 ||
      shot.x > state.world.width ||
      shot.y + shot.height < 0 ||
      shot.y > state.world.height
    )
      continue;
    const block = state.cover.find((piece) => aabbsOverlap(shot, piece));
    if (block) {
      if (--block.hp === 0) state.cover.splice(state.cover.indexOf(block), 1);
      events.push({ type: 'sound', cue: 'hit' });
      continue;
    }
    if (shot.owner === 'player') {
      const enemy = state.enemies.find((target) => aabbsOverlap(shot, target));
      if (enemy) {
        state.enemies.splice(state.enemies.indexOf(enemy), 1);
        score(state, events, enemy.points);
        events.push({ type: 'sound', cue: 'hit' });
        continue;
      }
      if (state.bonus && aabbsOverlap(shot, state.bonus)) {
        state.pickups.push({
          x: state.bonus.x + state.bonus.width / 2 - 4,
          y: state.bonus.y,
          width: 8,
          height: 8,
          power: POWERS[randomIndex(state.rng, POWERS.length)]!,
        });
        state.bonus = null;
        score(state, events, 100);
        events.push({ type: 'sound', cue: 'bonus' });
        continue;
      }
    } else if (aabbsOverlap(shot, state.player)) {
      if (hitPlayer(state, events, false)) {
        state.shots = [];
        return;
      }
      continue;
    }
    remaining.push(shot);
  }
  state.shots = remaining;
}

/**
 * A bonus ship appears every six to ten seconds and drops one random pickup when shot.
 * Falling pickups activate on touching the player. Triple lasts eight seconds, rapid seven,
 * and shield ten or until it absorbs a shot. Different powers coexist and repeats refresh.
 * Clearing a wave starts a faster formation. A breach costs one life and restarts that wave.
 * Starting a formation refills cover and clears shots and uncollected pickups.
 */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  expire(state, state.powers, events);
  state.player.x = clamp(
    state.player.x + 2.7 * (Number(!!actions.right) - Number(!!actions.left)),
    0,
    state.world.width - state.player.width,
  );
  march(state);
  if (state.enemies.some((enemy) => enemy.y + enemy.height >= state.player.y)) {
    hitPlayer(state, events, true);
    return events;
  }
  if (state.tick >= state.bonusAt) {
    const vx = randomIndex(state.rng, 2) === 0 ? 2 : -2;
    state.bonus = {
      x: vx > 0 ? -18 : state.world.width,
      y: 14,
      width: 18,
      height: 6,
      vx,
    };
    state.bonusAt = state.tick + 360 + randomIndex(state.rng, 241);
  }
  if (state.bonus) {
    state.bonus.x += state.bonus.vx;
    if (
      state.bonus.x > state.world.width ||
      state.bonus.x + state.bonus.width < 0
    )
      state.bonus = null;
  }
  fire(state, actions, events);
  moveShots(state, events);
  if (state.gameOver) return events;
  const durations = { triple: 480, shield: 600, rapid: 420 };
  state.pickups = state.pickups.filter((pickup) => {
    pickup.y += 1.35;
    if (aabbsOverlap(pickup, state.player)) {
      activate(
        state,
        state.powers,
        events,
        pickup.power,
        durations[pickup.power],
      );
      events.push({ type: 'sound', cue: 'pickup' });
      return false;
    }
    return pickup.y < state.world.height;
  });
  if (state.enemies.length === 0) {
    nextLevel(state, events);
    wave(state);
  }
  return events;
}
