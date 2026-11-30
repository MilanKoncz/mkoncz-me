import {
  add,
  distance,
  fromAngle,
  length,
  normalize,
  random,
  randomIndex,
  rotate,
  scale,
  subtract,
  wrap,
  wrapPoint,
} from '../shared/index.ts';
import type {
  Circle,
  GameEvent,
  GameState,
  HorizontalActions,
  PowerTimers,
  Size,
  Vec,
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

/** This engine uses a fixed 360×260 world and three lives. */
export type Options = Record<string, never>;

/** Left and right steer. Hold thrust or fire to repeat. Hyperspace uses a rising edge. */
export interface Actions extends HorizontalActions {
  thrust?: boolean;
  fire?: boolean;
  hyperspace?: boolean;
}

export type Power = 'shield' | 'spread';

/** Bodies expose their current outline in world coordinates, in radians clockwise from +x. */
export interface Body extends Circle {
  velocity: Vec;
  angle: number;
  vertices: Vec[];
}

export type RockSize = 'large' | 'medium' | 'small';
export interface Rock extends Body {
  size: RockSize;
  spin: number;
  /** The unrotated outline relative to the center. */
  outline: Vec[];
}

export interface Shot extends Circle {
  velocity: Vec;
  owner: 'player' | 'saucer';
  expiresAt: number;
}

export interface Saucer extends Body {
  fireAt: number;
}

export interface Pickup extends Circle {
  power: Power;
  disappearsAt: number;
}

/** Centers wrap at the world edges except for the saucer, which traverses horizontally. */
export interface State extends GameState {
  ship: Body;
  rocks: Rock[];
  shots: Shot[];
  saucer: Saucer | null;
  pickups: Pickup[];
  powers: PowerTimers<Power>;
  fireAt: number;
  jumpAt: number;
  jumpHeld: boolean;
  saucerAt: number;
  invulnerableUntil: number;
  rocksDestroyed: number;
}

export type Event = GameEvent<
  Power,
  | 'shoot'
  | 'saucerShoot'
  | 'break'
  | 'saucer'
  | 'jump'
  | 'pickup'
  | 'shield'
  | 'crash'
>;

const SHIP: readonly Vec[] = [
  { x: 11, y: 0 },
  { x: -8, y: 7 },
  { x: -4, y: 0 },
  { x: -8, y: -7 },
];
const SAUCER: readonly Vec[] = [
  { x: -13, y: 1 },
  { x: -6, y: -3 },
  { x: -3, y: -7 },
  { x: 3, y: -7 },
  { x: 6, y: -3 },
  { x: 13, y: 1 },
  { x: 6, y: 5 },
  { x: -6, y: 5 },
];
const RADII: Record<RockSize, number> = { large: 21, medium: 13, small: 7 };

/**
 * Tuning, in ticks of 1/60 s and world units. A calm start: three large rocks on level 1, slowly more,
 * at most eight; slow rocks; the saucer only from level 3 and rarely; a long grace after a respawn.
 */
export const TUNING = {
  /** Large rocks per wave: 3 on levels 1 and 2, one more every second level, at most 8. */
  rocks: (level: number): number =>
    Math.min(8, 3 + Math.floor((level - 1) / 2)),
  /** Speed of a rock: base plus a bonus for smaller rocks plus a random share, then a level factor. */
  rockSpeed: {
    base: 0.7,
    perRadius: 0.05,
    random: 0.4,
    perLevel: 0.05,
    maxLevels: 10,
  },
  saucerFrom: 3,
  /** Ticks until the next saucer: at least this, plus up to spread. */
  saucerEvery: { at: 900, spread: 600 },
  /** Ticks between saucer shots: max(floor, base - perLevel × level). */
  saucerFire: { base: 100, perLevel: 5, floor: 45 },
  startGrace: 180,
  respawnGrace: 240,
  /** Every nth destroyed rock drops a pickup. */
  dropEvery: 3,
} as const;

/** "Never" for the saucer clock: far beyond any game, and still a plain number in JSON. */
const NEVER = Number.MAX_SAFE_INTEGER;
const POINTS: Record<RockSize, number> = { large: 20, medium: 50, small: 100 };

function updateOutline(body: Body, outline: readonly Vec[]): void {
  body.vertices = outline.map((vertex) =>
    add(body.position, rotate(vertex, body.angle)),
  );
}

function body(position: Vec, velocity: Vec, radius: number, angle = 0): Body {
  return { position, velocity, radius, angle, vertices: [] };
}

function newShip(world: Size): Body {
  const ship = body(
    { x: world.width / 2, y: world.height / 2 },
    { x: 0, y: 0 },
    8,
    -Math.PI / 2,
  );
  updateOutline(ship, SHIP);
  return ship;
}

function wrappedDelta(from: Vec, to: Vec, world: Size): Vec {
  const delta = subtract(to, from);
  return {
    x: wrap(delta.x + world.width / 2, world.width) - world.width / 2,
    y: wrap(delta.y + world.height / 2, world.height) - world.height / 2,
  };
}

function touches(state: State, a: Circle, b: Circle): boolean {
  return (
    length(wrappedDelta(a.position, b.position, state.world)) <=
    a.radius + b.radius
  );
}

function makeRock(
  state: State,
  position: Vec,
  size: RockSize,
  direction: number,
): Rock {
  const radius = RADII[size];
  const t = TUNING.rockSpeed;
  const speed =
    (t.base + (21 - radius) * t.perRadius + random(state.rng) * t.random) *
    (1 + Math.min(state.level - 1, t.maxLevels) * t.perLevel);
  const rock: Rock = {
    ...body(
      position,
      scale(fromAngle(direction), speed),
      radius,
      random(state.rng) * 2 * Math.PI,
    ),
    size,
    spin: (random(state.rng) - 0.5) * 0.06,
    outline: Array.from({ length: 9 }, (_, i) =>
      scale(
        fromAngle((i * 2 * Math.PI) / 9),
        (0.7 + random(state.rng) * 0.3) * radius,
      ),
    ),
  };
  updateOutline(rock, rock.outline);
  return rock;
}

/** Schedules the next saucer; before its level it never comes. */
function nextSaucer(state: State): void {
  state.saucerAt =
    state.level >= TUNING.saucerFrom
      ? state.tick +
        TUNING.saucerEvery.at +
        randomIndex(state.rng, TUNING.saucerEvery.spread + 1)
      : NEVER;
}

function wave(state: State): void {
  const count = TUNING.rocks(state.level);
  const offset = random(state.rng) * 2 * Math.PI;
  state.rocks = Array.from({ length: count }, (_, i) => {
    const angle = offset + (2 * Math.PI * i) / count;
    const position = wrapPoint(
      add(
        state.ship.position,
        scale(fromAngle(angle), 92 + random(state.rng) * 21),
      ),
      state.world,
    );
    return makeRock(
      state,
      position,
      'large',
      angle + (random(state.rng) - 0.5) * Math.PI,
    );
  });
  nextSaucer(state);
}

/** Creates the first wave and a stationary ship pointing up. */
export function createGame(options: Options = {}, seed = 0): State {
  void options;
  const core = initialState({ width: 360, height: 260 }, seed, 3);
  const state: State = {
    ...core,
    ship: newShip(core.world),
    rocks: [],
    shots: [],
    saucer: null,
    pickups: [],
    powers: {},
    fireAt: 0,
    jumpAt: 0,
    jumpHeld: false,
    saucerAt: 0,
    // A short grace at the start, as after a respawn, so a rock cannot hit before the first move.
    invulnerableUntil: TUNING.startGrace,
    rocksDestroyed: 0,
  };
  wave(state);
  return state;
}

function hitShip(state: State, events: Event[], jumpFailure = false): boolean {
  if (!jumpFailure && state.tick < state.invulnerableUntil) return false;
  if (consume(state.powers, events, 'shield')) {
    state.invulnerableUntil = state.tick + 45;
    events.push({ type: 'sound', cue: 'shield' });
    return false;
  }
  events.push({ type: 'sound', cue: 'crash' });
  loseLife(state, events);
  if (!state.gameOver) {
    state.ship = newShip(state.world);
    state.invulnerableUntil = state.tick + TUNING.respawnGrace;
  }
  return true;
}

function moveShip(state: State, actions: Actions, events: Event[]): boolean {
  const ship = state.ship;
  const jump =
    actions.hyperspace && !state.jumpHeld && state.tick >= state.jumpAt;
  state.jumpHeld = actions.hyperspace === true;
  if (jump) {
    state.jumpAt = state.tick + 150;
    events.push({ type: 'sound', cue: 'jump' });
    ship.position = {
      x: random(state.rng) * state.world.width,
      y: random(state.rng) * state.world.height,
    };
    ship.velocity = scale(ship.velocity, 0.4);
    updateOutline(ship, SHIP);
    if (
      (random(state.rng) < 0.15 ||
        state.rocks.some((rock) => touches(state, ship, rock))) &&
      hitShip(state, events, true)
    )
      return false;
  }
  ship.angle = wrap(
    ship.angle + 0.085 * (Number(!!actions.right) - Number(!!actions.left)),
    2 * Math.PI,
  );
  if (actions.thrust)
    ship.velocity = add(ship.velocity, scale(fromAngle(ship.angle), 0.15));
  const speed = length(ship.velocity);
  ship.velocity = scale(ship.velocity, speed > 5 ? 5 / speed : 0.993);
  ship.position = wrapPoint(add(ship.position, ship.velocity), state.world);
  updateOutline(ship, SHIP);
  if (actions.fire && state.tick >= state.fireAt) {
    for (const offset of state.powers.spread === undefined
      ? [0]
      : [-0.24, 0, 0.24]) {
      const direction = fromAngle(ship.angle + offset);
      state.shots.push({
        position: wrapPoint(
          add(ship.position, scale(direction, 12)),
          state.world,
        ),
        velocity: add(ship.velocity, scale(direction, 5.4)),
        radius: 1.4,
        owner: 'player',
        expiresAt: state.tick + 58,
      });
    }
    state.fireAt = state.tick + 13;
    events.push({ type: 'sound', cue: 'shoot' });
  }
  return true;
}

function moveSaucer(state: State, events: Event[]): void {
  if (!state.saucer && state.tick >= state.saucerAt) {
    const sign = randomIndex(state.rng, 2) === 0 ? 1 : -1;
    state.saucer = {
      ...body(
        {
          x: sign > 0 ? -13 : state.world.width + 13,
          y: 20 + random(state.rng) * (state.world.height - 40),
        },
        { x: sign * Math.min(3, 1.6 + 0.1 * state.level), y: 0 },
        11,
      ),
      fireAt: state.tick + 38,
    };
    nextSaucer(state);
  }
  const saucer = state.saucer;
  if (!saucer) return;
  saucer.position = add(saucer.position, saucer.velocity);
  updateOutline(saucer, SAUCER);
  if (saucer.position.x < -13 || saucer.position.x > state.world.width + 13) {
    state.saucer = null;
    return;
  }
  if (state.tick >= saucer.fireAt) {
    const direction = normalize(
      wrappedDelta(saucer.position, state.ship.position, state.world),
    );
    state.shots.push({
      position: { ...saucer.position },
      velocity: scale(direction, Math.min(5.1, 3 + 0.15 * state.level)),
      radius: 1.6,
      owner: 'saucer',
      expiresAt: state.tick + 84,
    });
    const fire = TUNING.saucerFire;
    saucer.fireAt =
      state.tick +
      Math.max(fire.floor, fire.base - fire.perLevel * state.level);
    events.push({ type: 'sound', cue: 'saucerShoot' });
  }
}

function drop(state: State, position: Vec): void {
  const power = randomIndex(state.rng, 2) === 0 ? 'shield' : 'spread';
  state.pickups.push({
    position: wrapPoint(position, state.world),
    radius: 5,
    power,
    disappearsAt: state.tick + 600,
  });
}

function breakRock(state: State, rock: Rock, events: Event[]): void {
  state.rocks.splice(state.rocks.indexOf(rock), 1);
  if (rock.size !== 'small') {
    const size = rock.size === 'large' ? 'medium' : 'small';
    const direction = Math.atan2(rock.velocity.y, rock.velocity.x);
    for (const offset of [-0.9, 0.9]) {
      const angle = direction + offset;
      const position = wrapPoint(
        add(rock.position, scale(fromAngle(angle), RADII[size] * 0.5)),
        state.world,
      );
      state.rocks.push(makeRock(state, position, size, angle));
    }
  }
  score(state, events, POINTS[rock.size]);
  events.push({ type: 'sound', cue: 'break' });
  if (++state.rocksDestroyed % TUNING.dropEvery === 0)
    drop(state, rock.position);
}

function moveShots(state: State, events: Event[]): void {
  const remaining: Shot[] = [];
  for (const shot of state.shots) {
    if (state.gameOver) break;
    if (state.tick >= shot.expiresAt) continue;
    shot.position = wrapPoint(add(shot.position, shot.velocity), state.world);
    if (shot.owner === 'player') {
      const rock = state.rocks.find((target) => touches(state, shot, target));
      if (rock) {
        breakRock(state, rock, events);
        continue;
      }
      if (state.saucer && touches(state, shot, state.saucer)) {
        drop(state, state.saucer.position);
        state.saucer = null;
        score(state, events, 250);
        events.push({ type: 'sound', cue: 'saucer' });
        continue;
      }
    } else if (touches(state, shot, state.ship)) {
      hitShip(state, events);
      continue;
    }
    remaining.push(shot);
  }
  state.shots = remaining;
}

/**
 * Every third destroyed rock and each shot-down saucer drops a random pickup for ten seconds.
 * Shield lasts twelve seconds or until consumed by a hit. Spread lasts nine seconds.
 * Different powers coexist and repeats refresh. Hyperspace recharges for 150 ticks and
 * risks a 15% failure plus collisions at the destination. A shield can absorb a failed jump.
 */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  expire(state, state.powers, events);
  if (!moveShip(state, actions, events)) return events;
  for (const rock of state.rocks) {
    rock.position = wrapPoint(add(rock.position, rock.velocity), state.world);
    rock.angle = wrap(rock.angle + rock.spin, 2 * Math.PI);
    updateOutline(rock, rock.outline);
  }
  moveSaucer(state, events);
  moveShots(state, events);
  if (state.gameOver) return events;
  if (
    state.rocks.some((rock) => touches(state, state.ship, rock)) ||
    (state.saucer &&
      distance(state.ship.position, state.saucer.position) <=
        state.ship.radius + state.saucer.radius)
  ) {
    hitShip(state, events);
  }
  if (state.gameOver) return events;
  state.pickups = state.pickups.filter((pickup) => {
    if (pickup.disappearsAt <= state.tick) return false;
    if (!touches(state, pickup, state.ship)) return true;
    activate(
      state,
      state.powers,
      events,
      pickup.power,
      pickup.power === 'shield' ? 720 : 540,
    );
    events.push({ type: 'sound', cue: 'pickup' });
    return false;
  });
  if (state.rocks.length === 0) {
    nextLevel(state, events);
    wave(state);
  }
  return events;
}
