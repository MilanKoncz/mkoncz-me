import {
  add,
  DIRECTIONS,
  DIRECTION_VECTOR,
  randomIndex,
  wrap,
} from '../shared/index.ts';
import type {
  Aabb,
  Direction,
  DirectionActions,
  GameEvent,
  GameState,
  PowerTimers,
  Vec,
} from '../shared/index.ts';
import {
  activate,
  beginTick,
  expire,
  initialState,
  loseLife,
  nextLevel,
  score,
} from '../shared/runtime.ts';

/** This engine uses a fixed 21×15 world and three lives. */
export type Options = Record<string, never>;

/** Hold a direction to queue a turn at the next available tile. Movement continues until blocked. */
export type Actions = DirectionActions;
export type Power = 'energy' | 'speed' | 'freeze';
export type ChaserKind = 'direct' | 'ambush' | 'patrol' | 'erratic';

/** Actors' positions are tile centers. Direction is the last successful movement direction. */
export interface Actor {
  position: Vec;
  direction: Direction | null;
  radius: number;
}

/** Returning chasers are intangible until respawnAt, even while energy is active. */
export interface Chaser extends Actor {
  kind: ChaserKind;
  spawn: Vec;
  respawnAt: number;
}

export interface Pellet {
  position: Vec;
  energy: boolean;
  radius: number;
}

/** Walls use top-left coordinates. The side tunnel wraps on y = 7.5. */
export interface State extends GameState {
  walls: Aabb[];
  pellets: Pellet[];
  player: Actor;
  chasers: Chaser[];
  queuedDirection: Direction | null;
  playerMoveAt: number;
  chaserMoveAt: number;
  invulnerableUntil: number;
  patrolIndex: number;
  pelletsEaten: number;
  pickups: {
    position: Vec;
    radius: number;
    power: 'speed' | 'freeze';
    disappearsAt: number;
  }[];
  powers: PowerTimers<Power>;
}

export type Event = GameEvent<
  Power,
  'dot' | 'energy' | 'chaser' | 'pickup' | 'crash'
>;

/**
 * Speeds as ticks per tile, a quarter slower than the first tuning (7, 4, 13 − level, + 3), times 4/3.
 * Fractional periods keep their remainder, so the player steps every 9, 9 and 10 ticks: 28/3 on average.
 * Power durations grow by the same share, so a power still covers as many tiles.
 */
export const TUNING = {
  player: 28 / 3,
  playerBoosted: 16 / 3,
  /** Chasers: (max(floor, base − level) + fleeing) × 4/3. */
  chaser: { base: 13, floor: 5, fleeing: 3, factor: 4 / 3 },
  energy: 480,
  speed: 560,
  freeze: 240,
} as const;

/**
 * The next move after one due now. On time, the remainder carries over; after a long wait
 * (a freeze, a pause after a loss) it starts afresh from now, so nothing moves twice in a row.
 */
function next(due: number, tick: number, period: number): number {
  return (due > tick - 1 ? due : tick) + period;
}

const WIDTH = 21;
const HEIGHT = 15;
const TUNNEL = 7;
const ISLANDS = [
  [2, 2, 3, 2],
  [7, 2, 1, 3],
  [10, 1, 3, 2],
  [15, 2, 4, 2],
  [2, 5, 3, 1],
  [9, 5, 3, 1],
  [14, 5, 2, 3],
  [18, 5, 1, 2],
  [4, 7, 2, 3],
  [8, 8, 4, 1],
  [17, 8, 2, 2],
  [2, 10, 1, 2],
  [7, 10, 1, 3],
  [10, 11, 5, 1],
  [4, 12, 2, 1],
  [16, 12, 3, 1],
] as const;
const PATROL: readonly Vec[] = [
  { x: 17.5, y: 10.5 },
  { x: 19.5, y: 10.5 },
  { x: 19.5, y: 13.5 },
  { x: 17.5, y: 13.5 },
];
const PLAYER_START = { x: 10.5, y: 13.5 };
const ENERGY = new Set([22, 40, 274, 292]);
const same = (a: Vec, b: Vec): boolean => a.x === b.x && a.y === b.y;
const tileKey = ({ x, y }: Vec): number =>
  Math.floor(y) * WIDTH + Math.floor(x);
const center = (x: number, y: number): Vec => ({ x: x + 0.5, y: y + 0.5 });

function isWall(x: number, y: number): boolean {
  return (
    y === 0 ||
    y === HEIGHT - 1 ||
    ((x === 0 || x === WIDTH - 1) && y !== TUNNEL) ||
    ISLANDS.some(
      ([left, top, width, height]) =>
        x >= left && x < left + width && y >= top && y < top + height,
    )
  );
}

function neighbor(point: Vec, direction: Direction): Vec | null {
  const next = add(point, DIRECTION_VECTOR[direction]);
  if (Math.floor(next.y) === TUNNEL) next.x = wrap(next.x, WIDTH);
  return isWall(Math.floor(next.x), Math.floor(next.y)) ? null : next;
}

function neighbors(position: Vec): { position: Vec; direction: Direction }[] {
  return DIRECTIONS.flatMap((direction) => {
    const next = neighbor(position, direction);
    return next ? [{ position: next, direction }] : [];
  });
}

function resetActors(state: State): void {
  state.player = {
    position: { ...PLAYER_START },
    radius: 0.36,
    direction: null,
  };
  const spawns: Readonly<Record<ChaserKind, Vec>> = {
    direct: center(9, 7),
    ambush: center(10, 7),
    patrol: center(11, 7),
    erratic: center(12, 7),
  };
  // Chasers leave the pen one after another, two seconds apart, the first after two seconds.
  const release: Readonly<Record<ChaserKind, number>> = {
    direct: 120,
    ambush: 240,
    patrol: 360,
    erratic: 480,
  };
  state.chasers = (Object.keys(spawns) as ChaserKind[]).map((kind) => ({
    kind,
    position: { ...spawns[kind] },
    spawn: spawns[kind],
    direction: null,
    radius: 0.36,
    respawnAt: state.tick + release[kind],
  }));
  state.queuedDirection = null;
  state.patrolIndex = 0;
  state.playerMoveAt = state.tick + 1;
  state.chaserMoveAt = state.tick + 18;
}

function fillPellets(state: State): void {
  state.pellets = [];
  state.pelletsEaten = 0;
  state.pickups = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const position = center(x, y);
      if (
        isWall(x, y) ||
        same(position, PLAYER_START) ||
        state.chasers.some((chaser) => same(chaser.spawn, position))
      )
        continue;
      const energy = ENERGY.has(tileKey(position));
      state.pellets.push({ position, energy, radius: energy ? 0.23 : 0.09 });
    }
  }
}

/** Builds the original maze, populates all corridors, and places the four chasers. */
export function createGame(options: Options = {}, seed = 0): State {
  void options;
  const walls: Aabb[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (isWall(x, y)) walls.push({ x, y, width: 1, height: 1 });
    }
  }
  const state: State = {
    ...initialState({ width: WIDTH, height: HEIGHT }, seed, 3),
    walls,
    pellets: [],
    player: { position: { ...PLAYER_START }, radius: 0.36, direction: null },
    chasers: [],
    queuedDirection: null,
    playerMoveAt: 0,
    chaserMoveAt: 0,
    invulnerableUntil: 0,
    patrolIndex: 0,
    pelletsEaten: 0,
    pickups: [],
    powers: {},
  };
  resetActors(state);
  fillPellets(state);
  return state;
}

function distancesFrom(target: Vec): Map<number, number> {
  const distances = new Map([[tileKey(target), 0]]);
  const queue = [target];
  for (const point of queue) {
    const distance = distances.get(tileKey(point))!;
    for (const { position } of neighbors(point)) {
      const key = tileKey(position);
      if (!distances.has(key)) {
        distances.set(key, distance + 1);
        queue.push(position);
      }
    }
  }
  return distances;
}

function moveChasers(state: State): void {
  const distanceCache = new Map<number, Map<number, number>>();
  for (const chaser of state.chasers) {
    if (state.tick < chaser.respawnAt) continue;
    const choices = neighbors(chaser.position);
    if (!choices.length) continue;
    let target = state.player.position;
    const vulnerable = state.powers.energy !== undefined;
    if (!vulnerable && chaser.kind === 'erratic') {
      const pick = choices[randomIndex(state.rng, choices.length)]!;
      Object.assign(chaser, pick);
      continue;
    }
    if (!vulnerable && chaser.kind === 'ambush' && state.player.direction) {
      for (let i = 0; i < 4; i++) {
        const next = neighbor(target, state.player.direction);
        if (!next) break;
        target = next;
      }
    }
    if (!vulnerable && chaser.kind === 'patrol') {
      if (same(chaser.position, PATROL[state.patrolIndex]!))
        state.patrolIndex = (state.patrolIndex + 1) % PATROL.length;
      target = PATROL[state.patrolIndex]!;
    }
    const key = tileKey(target);
    let distances = distanceCache.get(key);
    if (!distances) {
      distances = distancesFrom(target);
      distanceCache.set(key, distances);
    }
    const sign = vulnerable ? -1 : 1;
    const metric = (position: Vec) =>
      sign * (distances.get(tileKey(position)) ?? Infinity);
    const pick = choices.reduce((best, path) =>
      metric(path.position) < metric(best.position) ? path : best,
    );
    Object.assign(chaser, pick);
  }
}

function collect(state: State, events: Event[]): void {
  const pellet = state.pellets.find((item) =>
    same(item.position, state.player.position),
  );
  if (pellet) {
    state.pellets.splice(state.pellets.indexOf(pellet), 1);
    score(state, events, pellet.energy ? 50 : 10);
    events.push({ type: 'sound', cue: pellet.energy ? 'energy' : 'dot' });
    if (pellet.energy)
      activate(state, state.powers, events, 'energy', TUNING.energy);
    if (++state.pelletsEaten % 24 === 0) {
      const speed = state.pelletsEaten % 48 === 24;
      state.pickups.push({
        position: speed ? center(6, 7) : center(13, 7),
        radius: 0.27,
        power: speed ? 'speed' : 'freeze',
        disappearsAt: state.tick + 600,
      });
    }
  }
  state.pickups = state.pickups.filter((pickup) => {
    if (pickup.disappearsAt <= state.tick) return false;
    if (!same(pickup.position, state.player.position)) return true;
    activate(
      state,
      state.powers,
      events,
      pickup.power,
      pickup.power === 'speed' ? TUNING.speed : TUNING.freeze,
    );
    events.push({ type: 'sound', cue: 'pickup' });
    return false;
  });
}

function collide(state: State, chaser: Chaser, events: Event[]): boolean {
  if (state.tick < chaser.respawnAt) return false;
  if (state.powers.energy !== undefined) {
    score(state, events, 200);
    events.push({ type: 'sound', cue: 'chaser' });
    chaser.position = { ...chaser.spawn };
    chaser.direction = null;
    chaser.respawnAt = state.tick + 120;
  } else if (state.tick >= state.invulnerableUntil) {
    events.push({ type: 'sound', cue: 'crash' });
    loseLife(state, events);
    if (!state.gameOver) {
      resetActors(state);
      state.invulnerableUntil = state.tick + 120;
      // A breath after a loss: the player stands for a moment before moving again.
      state.playerMoveAt = state.tick + 45;
    }
    return true;
  }
  return false;
}

/**
 * Energy dots make chasers flee and vulnerable for eight seconds. Every 24 dots spawns a
 * ten-second pickup near the tunnel, alternating speed and freeze. Speed lasts nine and a third
 * seconds and freeze lasts four. Different powers coexist and repeats refresh.
 * Clearing the dots refills the maze and speeds up the chasers.
 */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  expire(state, state.powers, events);
  state.queuedDirection =
    DIRECTIONS.find((direction) => actions[direction]) ?? state.queuedDirection;
  if (state.tick >= state.playerMoveAt) {
    for (const direction of [state.queuedDirection, state.player.direction]) {
      if (!direction) continue;
      const position = neighbor(state.player.position, direction);
      if (position) {
        Object.assign(state.player, { position, direction });
        if (direction === state.queuedDirection) state.queuedDirection = null;
        break;
      }
    }
    state.playerMoveAt = next(
      state.playerMoveAt,
      state.tick,
      state.powers.speed === undefined ? TUNING.player : TUNING.playerBoosted,
    );
  }
  collect(state, events);
  for (const chaser of state.chasers) {
    if (
      same(chaser.position, state.player.position) &&
      collide(state, chaser, events)
    )
      return events;
  }
  if (state.tick >= state.chaserMoveAt && state.powers.freeze === undefined) {
    moveChasers(state);
    const c = TUNING.chaser;
    state.chaserMoveAt = next(
      state.chaserMoveAt,
      state.tick,
      (Math.max(c.floor, c.base - state.level) +
        (state.powers.energy === undefined ? 0 : c.fleeing)) *
        c.factor,
    );
    for (const chaser of state.chasers) {
      if (
        same(chaser.position, state.player.position) &&
        collide(state, chaser, events)
      )
        return events;
    }
  }
  if (state.pellets.length === 0) {
    nextLevel(state, events);
    resetActors(state);
    fillPellets(state);
  }
  return events;
}
