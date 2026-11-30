import {
  aabbsOverlap,
  add,
  clamp,
  dot,
  fromAngle,
  normalize,
  randomIndex,
  rotate,
  scale,
  subtract,
} from '../shared/index.ts';
import type {
  Aabb,
  Circle,
  GameEvent,
  GameState,
  HorizontalActions,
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

/** This engine uses a fixed 300×240 world and three lives. */
export type Options = Record<string, never>;

/** Hold left or right to move, launch to serve a docked ball, and fire to use an active laser. */
export interface Actions extends HorizontalActions {
  launch?: boolean;
  fire?: boolean;
}

export type Power = 'multiball' | 'wide' | 'laser';

/** Ball positions are centers. Temporary balls can expire when multiball ends. */
export interface Ball extends Circle {
  velocity: Vec;
  docked: boolean;
  temporary: boolean;
}

export interface Brick extends Aabb {
  hp: number;
  maxHp: number;
}

export interface Pickup extends Aabb {
  power: Power;
}

/** The paddle, bricks, laser bolts and falling pickups use top-left coordinates. */
export interface State extends GameState {
  paddle: Aabb;
  balls: Ball[];
  bricks: Brick[];
  lasers: Aabb[];
  pickups: Pickup[];
  powers: PowerTimers<Power>;
  fireAt: number;
  bricksDestroyed: number;
}

export type Event = GameEvent<
  Power,
  'serve' | 'bounce' | 'brick' | 'laser' | 'pickup' | 'miss'
>;

const LAYOUTS = [
  ['.11111111.', '111.11.111', '1111111111', '.11.11.11.'],
  ['..222222..', '.21111112.', '2112112112', '.21111112.', '..111111..'],
  ['2.221122.2', '2222222222', '.21111112.', '..211112..', '...2112...'],
];
const POWERS: readonly Power[] = ['multiball', 'wide', 'laser'];
const WIDTH = 44;

function dock(state: State): void {
  state.balls = [
    {
      position: {
        x: state.paddle.x + state.paddle.width / 2,
        y: state.paddle.y - 3,
      },
      radius: 3,
      velocity: { x: 0, y: 0 },
      docked: true,
      temporary: false,
    },
  ];
}

function wave(state: State): void {
  const layout = LAYOUTS[(state.level - 1) % LAYOUTS.length]!;
  state.bricks = layout.flatMap((row, y) =>
    Array.from(row).flatMap((symbol, x) => {
      if (symbol === '.') return [];
      const hp = Math.min(
        4,
        Number(symbol) + Math.floor((state.level - 1) / LAYOUTS.length),
      );
      return [
        {
          x: 11 + x * 28,
          y: 29 + y * 14,
          width: 26,
          height: 10,
          hp,
          maxHp: hp,
        },
      ];
    }),
  );
  state.lasers = [];
  dock(state);
}

/** Creates the first brick layout and a ball docked above the paddle. */
export function createGame(options: Options = {}, seed = 0): State {
  void options;
  const state: State = {
    ...initialState({ width: 300, height: 240 }, seed, 3),
    paddle: { x: (300 - WIDTH) / 2, y: 218, width: WIDTH, height: 7 },
    balls: [],
    bricks: [],
    lasers: [],
    pickups: [],
    powers: {},
    fireAt: 0,
    bricksDestroyed: 0,
  };
  wave(state);
  return state;
}

function setPaddleWidth(state: State): void {
  const width = state.powers.wide === undefined ? WIDTH : 72;
  state.paddle.x = clamp(
    state.paddle.x + (state.paddle.width - width) / 2,
    0,
    state.world.width - width,
  );
  state.paddle.width = width;
}

const ballSpeed = (level: number): number =>
  Math.min(6.6, 3.1 + 0.34 * (level - 1));

function damage(state: State, brick: Brick, events: Event[]): void {
  brick.hp -= 1;
  score(state, events, brick.hp === 0 ? 25 : 5);
  events.push({ type: 'sound', cue: 'brick' });
  if (brick.hp > 0) return;
  state.bricks.splice(state.bricks.indexOf(brick), 1);
  if (++state.bricksDestroyed % 5 === 0) {
    state.pickups.push({
      x: brick.x + brick.width / 2 - 4,
      y: brick.y,
      width: 8,
      height: 8,
      power: POWERS[randomIndex(state.rng, POWERS.length)]!,
    });
  }
}

interface Contact {
  time: number;
  normal: Vec;
}

/** Earliest impact with a rectangle's faces or rounded corners. Time is measured in ticks. */
function sweepBox(ball: Ball, box: Aabb, limit: number): Contact | null {
  const { position, velocity, radius } = ball;
  const left = box.x;
  const right = left + box.width;
  const top = box.y;
  const bottom = top + box.height;
  const nearX = clamp(position.x, left, right);
  const nearY = clamp(position.y, top, bottom);
  const initialDelta = subtract(position, { x: nearX, y: nearY });
  const initialDistance = dot(initialDelta, initialDelta);
  if (
    initialDistance > 0 &&
    initialDistance <= radius * radius &&
    dot(velocity, initialDelta) < 0
  ) {
    return { time: 0, normal: normalize(initialDelta) };
  }

  let first: Contact | null = null;
  const consider = (time: number, normal: Vec) => {
    if (
      time >= 0 &&
      time <= limit &&
      (!first || time < first.time) &&
      dot(velocity, normal) < 0
    ) {
      first = { time, normal };
    }
  };
  if (velocity.x !== 0) {
    const sign = Math.sign(velocity.x);
    const time =
      ((sign > 0 ? left : right) - sign * radius - position.x) / velocity.x;
    const y = position.y + time * velocity.y;
    if (y >= top && y <= bottom) consider(time, { x: -sign, y: 0 });
  }
  if (velocity.y !== 0) {
    const sign = Math.sign(velocity.y);
    const time =
      ((sign > 0 ? top : bottom) - sign * radius - position.y) / velocity.y;
    const x = position.x + time * velocity.x;
    if (x >= left && x <= right) consider(time, { x: 0, y: -sign });
  }
  const speedSquared = dot(velocity, velocity);
  if (speedSquared === 0) return first;
  for (const xSign of [-1, 1]) {
    for (const ySign of [-1, 1]) {
      const corner = {
        x: xSign < 0 ? left : right,
        y: ySign < 0 ? top : bottom,
      };
      const fromCorner = subtract(position, corner);
      const along = dot(fromCorner, velocity);
      const discriminant =
        along * along -
        speedSquared * (dot(fromCorner, fromCorner) - radius * radius);
      if (discriminant <= 0) continue;
      const time = (-along - Math.sqrt(discriminant)) / speedSquared;
      const normal = normalize(add(fromCorner, scale(velocity, time)));
      if (xSign * normal.x >= 0 && ySign * normal.y >= 0)
        consider(time, normal);
    }
  }
  return first;
}

type Impact = Contact & { target: 'wall' | 'paddle' | Brick };

function firstImpact(state: State, ball: Ball, limit: number): Impact | null {
  let first: Impact | null = null;
  const consider = (contact: Contact | null, target: Impact['target']) => {
    if (
      contact &&
      contact.time >= 0 &&
      contact.time <= limit &&
      (!first || contact.time < first.time)
    ) {
      first = { ...contact, target };
    }
  };
  const { position, velocity, radius } = ball;
  if (velocity.x < 0)
    consider(
      { time: (radius - position.x) / velocity.x, normal: { x: 1, y: 0 } },
      'wall',
    );
  if (velocity.x > 0) {
    consider(
      {
        time: (state.world.width - radius - position.x) / velocity.x,
        normal: { x: -1, y: 0 },
      },
      'wall',
    );
  }
  if (velocity.y < 0)
    consider(
      { time: (radius - position.y) / velocity.y, normal: { x: 0, y: 1 } },
      'wall',
    );
  if (velocity.y > 0 && position.y < state.paddle.y) {
    const paddle = sweepBox(ball, state.paddle, limit);
    if (paddle && paddle.normal.y < 0) consider(paddle, 'paddle');
  }
  for (const brick of state.bricks)
    consider(sweepBox(ball, brick, limit), brick);
  return first;
}

function moveBall(state: State, ball: Ball, events: Event[]): void {
  let remaining = 1;
  for (let count = 0; count < 8 && remaining > 0; count++) {
    const impact = firstImpact(state, ball, remaining);
    if (!impact) {
      ball.position = add(ball.position, scale(ball.velocity, remaining));
      return;
    }
    const { time, target, normal } = impact;
    ball.position = add(ball.position, scale(ball.velocity, time));
    remaining -= time;
    if (target === 'paddle') {
      const center = state.paddle.x + state.paddle.width / 2;
      const offset = clamp(
        (ball.position.x - center) / (state.paddle.width / 2),
        -1,
        1,
      );
      ball.velocity = scale(
        fromAngle(-Math.PI / 2 + offset * 1.12),
        ballSpeed(state.level),
      );
      ball.position.y = state.paddle.y - ball.radius;
    } else {
      ball.velocity = subtract(
        ball.velocity,
        scale(normal, 2 * dot(ball.velocity, normal)),
      );
      if (target !== 'wall') damage(state, target, events);
    }
    if (typeof target === 'string')
      events.push({ type: 'sound', cue: 'bounce' });
  }
}

function multiball(state: State): void {
  const source = state.balls.find((ball) => !ball.temporary);
  if (!source) return;
  const velocity = source.docked
    ? { x: 0, y: -ballSpeed(state.level) }
    : source.velocity;
  while (state.balls.length < 3) {
    const side = state.balls.length === 1 ? -1 : 1;
    state.balls.push({
      ...source,
      position: { ...source.position },
      velocity: rotate(velocity, side * 0.44),
      docked: false,
      temporary: true,
    });
  }
}

function moveLasers(state: State, actions: Actions, events: Event[]): void {
  if (
    actions.fire &&
    state.powers.laser !== undefined &&
    state.tick >= state.fireAt
  ) {
    for (const x of [
      state.paddle.x + 4,
      state.paddle.x + state.paddle.width - 6,
    ]) {
      state.lasers.push({ x, y: state.paddle.y - 7, width: 2, height: 7 });
    }
    state.fireAt = state.tick + 12;
    events.push({ type: 'sound', cue: 'laser' });
  }
  state.lasers = state.lasers.filter((laser) => {
    laser.y -= 5;
    const brick = state.bricks.findLast((candidate) =>
      aabbsOverlap(laser, candidate),
    );
    if (brick) damage(state, brick, events);
    return !brick && laser.y + laser.height >= 0;
  });
}

/**
 * Every fifth destroyed brick drops a random falling pickup. Multiball lasts ten seconds
 * and fills up to three balls. If the main ball falls, a survivor becomes the main ball.
 * Wide lasts ten seconds and laser lasts eight. Different powers coexist and repeats refresh.
 * Losing all balls costs one life. Cleared layouts advance the level and dock a new ball.
 * An active multiball adds two temporary balls whenever a new main ball is docked.
 */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  expire(state, state.powers, events);
  if (state.powers.multiball === undefined)
    state.balls = state.balls.filter((ball) => !ball.temporary);
  setPaddleWidth(state);
  state.paddle.x = clamp(
    state.paddle.x + 3.8 * (Number(!!actions.right) - Number(!!actions.left)),
    0,
    state.world.width - state.paddle.width,
  );
  for (const ball of state.balls) {
    if (ball.docked) {
      ball.position = {
        x: state.paddle.x + state.paddle.width / 2,
        y: state.paddle.y - ball.radius,
      };
      if (!actions.launch) continue;
      ball.docked = false;
      const sign = randomIndex(state.rng, 2) === 0 ? 1 : -1;
      ball.velocity = scale(
        fromAngle(-Math.PI / 2 + sign * 0.32),
        ballSpeed(state.level),
      );
      events.push({ type: 'sound', cue: 'serve' });
    }
    moveBall(state, ball, events);
  }
  moveLasers(state, actions, events);
  state.pickups = state.pickups.filter((pickup) => {
    pickup.y += 1.4;
    if (!aabbsOverlap(pickup, state.paddle))
      return pickup.y < state.world.height;
    const duration = pickup.power === 'laser' ? 480 : 600;
    activate(state, state.powers, events, pickup.power, duration);
    if (pickup.power === 'wide') setPaddleWidth(state);
    if (pickup.power === 'multiball') multiball(state);
    events.push({ type: 'sound', cue: 'pickup' });
    return false;
  });
  if (state.bricks.length === 0) {
    nextLevel(state, events);
    wave(state);
    if (state.powers.multiball !== undefined) multiball(state);
    return events;
  }
  state.balls = state.balls.filter(
    (ball) => ball.position.y - ball.radius < state.world.height,
  );
  if (state.balls.length > 0) {
    if (state.balls.every((ball) => ball.temporary))
      state.balls[0]!.temporary = false;
  } else {
    events.push({ type: 'sound', cue: 'miss' });
    loseLife(state, events);
    if (!state.gameOver) {
      dock(state);
      if (state.powers.multiball !== undefined) multiball(state);
    }
  }
  return events;
}
