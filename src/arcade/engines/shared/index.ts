/** The supported game identifiers, also used as high-score keys. */
export type GameId =
  'ttt' | 'snake' | 'invaders' | 'maze' | 'rocks' | 'breakout';

/** Persistence is supplied by the caller. An absent score is returned as undefined. */
export interface HighscoreStore {
  get(game: GameId): number | undefined;
  set(game: GameId, score: number): void;
}

/** Coordinates use a top-left origin, positive x to the right and positive y down. */
export interface Vec {
  x: number;
  y: number;
}

/** Positive dimensions measured from the top-left position. */
export interface Size {
  width: number;
  height: number;
}

export interface Aabb extends Vec, Size {}

export interface Circle {
  position: Vec;
  radius: number;
}

export interface Segment {
  from: Vec;
  to: Vec;
}

/** Vertices in world coordinates, with an implicit closing edge. */
export type Polygon = readonly Vec[];

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const subtract = (a: Vec, b: Vec): Vec => ({
  x: a.x - b.x,
  y: a.y - b.y,
});
export const scale = (v: Vec, factor: number): Vec => ({
  x: v.x * factor,
  y: v.y * factor,
});
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;
export const cross = (a: Vec, b: Vec): number => a.x * b.y - a.y * b.x;
export const length = (v: Vec): number => Math.hypot(v.x, v.y);
export const distance = (a: Vec, b: Vec): number => length(subtract(a, b));
export const normalize = (v: Vec): Vec => scale(v, 1 / (length(v) || 1));
export const fromAngle = (angle: number): Vec => ({
  x: Math.cos(angle),
  y: Math.sin(angle),
});
export const rotate = (v: Vec, angle: number): Vec => ({
  x: v.x * Math.cos(angle) - v.y * Math.sin(angle),
  y: v.x * Math.sin(angle) + v.y * Math.cos(angle),
});
export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));
export const wrap = (value: number, extent: number): number =>
  ((value % extent) + extent) % extent;
export const wrapPoint = (v: Vec, size: Size): Vec => ({
  x: wrap(v.x, size.width),
  y: wrap(v.y, size.height),
});

/** All intersection predicates count boundary contact. */
export const circlesOverlap = (a: Circle, b: Circle): boolean =>
  distance(a.position, b.position) <= a.radius + b.radius;
export const aabbsOverlap = (a: Aabb, b: Aabb): boolean =>
  a.x <= b.x + b.width &&
  a.x + a.width >= b.x &&
  a.y <= b.y + b.height &&
  a.y + a.height >= b.y;
export const circleOverlapsAabb = (circle: Circle, box: Aabb): boolean =>
  distance(circle.position, {
    x: clamp(circle.position.x, box.x, box.x + box.width),
    y: clamp(circle.position.y, box.y, box.y + box.height),
  }) <= circle.radius;

export function pointOnSegment(point: Vec, { from, to }: Segment): boolean {
  if (Math.abs(cross(subtract(to, from), subtract(point, from))) > 1e-9)
    return false;
  return (
    point.x >= Math.min(from.x, to.x) &&
    point.x <= Math.max(from.x, to.x) &&
    point.y >= Math.min(from.y, to.y) &&
    point.y <= Math.max(from.y, to.y)
  );
}

export function segmentsIntersect(a: Segment, b: Segment): boolean {
  const ab = subtract(a.to, a.from);
  const cd = subtract(b.to, b.from);
  const side = (value: number) =>
    Math.abs(value) <= 1e-9 ? 0 : Math.sign(value);
  const c = side(cross(ab, subtract(b.from, a.from)));
  const d = side(cross(ab, subtract(b.to, a.from)));
  const p = side(cross(cd, subtract(a.from, b.from)));
  const q = side(cross(cd, subtract(a.to, b.from)));
  return (
    (c * d < 0 && p * q < 0) ||
    pointOnSegment(b.from, a) ||
    pointOnSegment(b.to, a) ||
    pointOnSegment(a.from, b) ||
    pointOnSegment(a.to, b)
  );
}

export function segmentOverlapsCircle(
  { from, to }: Segment,
  circle: Circle,
): boolean {
  const delta = subtract(to, from);
  const projection = clamp(
    dot(subtract(circle.position, from), delta) / (dot(delta, delta) || 1),
    0,
    1,
  );
  return (
    distance(add(from, scale(delta, projection)), circle.position) <=
    circle.radius
  );
}

export function polygonEdges(polygon: Polygon): Segment[] {
  return polygon.map((from, i) => ({
    from,
    to: polygon[(i + 1) % polygon.length]!,
  }));
}

export function pointInPolygon(point: Vec, polygon: Polygon): boolean {
  let inside = false;
  for (const edge of polygonEdges(polygon)) {
    if (pointOnSegment(point, edge)) return true;
    const { from, to } = edge;
    if (
      from.y > point.y !== to.y > point.y &&
      point.x <
        from.x + ((point.y - from.y) * (to.x - from.x)) / (to.y - from.y)
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Handles both convex and concave polygons. */
export function polygonsOverlap(a: Polygon, b: Polygon): boolean {
  const edges = polygonEdges(b);
  return (
    a.some((point) => pointInPolygon(point, b)) ||
    b.some((point) => pointInPolygon(point, a)) ||
    polygonEdges(a).some((edge) =>
      edges.some((other) => segmentsIntersect(edge, other)),
    )
  );
}

/** Serializable 32-bit random stream. */
export interface Rng {
  value: number;
}

export const createRng = (seed: number): Rng => ({ value: seed >>> 0 });

/** Advances the stream and returns a number in [0, 1). */
export function random(rng: Rng): number {
  rng.value = (rng.value + 0x6d2b79f5) >>> 0;
  let n = Math.imul(rng.value ^ (rng.value >>> 15), rng.value | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [0, count), for a positive integer count. */
export const randomIndex = (rng: Rng, count: number): number =>
  Math.floor(random(rng) * count);

export const TICKS_PER_SECOND = 60;
export const TICK_MS = 1000 / TICKS_PER_SECOND;

export interface FixedClock {
  elapsedMs: number;
  /** Low-order compensation for repeated additions of fractional frame times. */
  compensationMs: number;
  ticks: number;
}

export const createFixedClock = (): FixedClock => ({
  elapsedMs: 0,
  compensationMs: 0,
  ticks: 0,
});

/** Adds a caller-supplied frame delta in milliseconds and returns the number of ticks due. */
export function advanceFixedClock(clock: FixedClock, deltaMs: number): number {
  if (!Number.isFinite(deltaMs) || deltaMs < 0)
    throw new RangeError('Invalid frame delta');
  const adjusted = deltaMs - clock.compensationMs;
  const total = clock.elapsedMs + adjusted;
  const ticks = Math.floor((total * TICKS_PER_SECOND) / 1000 + 1e-9);
  if (!Number.isSafeInteger(ticks))
    throw new RangeError('Frame delta exceeds tick range');
  clock.compensationMs = total - clock.elapsedMs - adjusted;
  clock.elapsedMs = total;
  const due = ticks - clock.ticks;
  clock.ticks = ticks;
  return due;
}

/** Digital action sampled every tick. Pause toggles on a rising edge. */
export interface PauseAction {
  pause?: boolean;
}

export interface HorizontalActions extends PauseAction {
  left?: boolean;
  right?: boolean;
}

export interface DirectionActions extends HorizontalActions {
  up?: boolean;
  down?: boolean;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

export const DIRECTIONS: readonly Direction[] = ['up', 'left', 'down', 'right'];
export const DIRECTION_VECTOR: Readonly<Record<Direction, Readonly<Vec>>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const opposite = (a: Direction, b: Direction): boolean =>
  dot(DIRECTION_VECTOR[a], DIRECTION_VECTOR[b]) === -1;

export interface GameState {
  world: Size;
  rng: Rng;
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  gameOver: boolean;
  /** Counts unpaused ticks, including the tick that ends the game. */
  tick: number;
  /** Input history for pause edge detection. */
  pauseHeld: boolean;
}

/**
 * Ordered notifications. Score changes carry the new total and the amount added. Life and level
 * changes carry the new counters. Power events mark collection, refresh, expiry or consumption.
 * Game over carries the final score. Sound cues are playback identifiers supplied by each game.
 */
export type GameEvent<
  Power extends string = never,
  Sound extends string = string,
> =
  | { type: 'scoreChanged'; score: number; delta: number }
  | { type: 'lifeLost'; lives: number }
  | { type: 'levelUp'; level: number }
  | { type: 'powerUpStarted' | 'powerUpEnded'; power: Power }
  | { type: 'gameOver'; score: number }
  | { type: 'sound'; cue: Sound };

/** Active powers keyed by kind. The value is the active tick at which the effect expires. */
export type PowerTimers<Power extends string> = Partial<Record<Power, number>>;

/** Activates a power for the given ticks. A repeat refreshes its duration without stacking. */
export function startPower<Power extends string>(
  timers: PowerTimers<Power>,
  power: Power,
  tick: number,
  duration: number,
): void {
  Object.defineProperty(timers, power, {
    value: tick + duration,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

/** Consumes a power immediately. Returns whether it was active. */
export function endPower<Power extends string>(
  timers: PowerTimers<Power>,
  power: Power,
): boolean {
  if (!Object.hasOwn(timers, power)) return false;
  delete timers[power];
  return true;
}

/** Removes expired powers and returns their kinds. Call at the start of each active tick. */
export function expirePowers<Power extends string>(
  timers: PowerTimers<Power>,
  tick: number,
): Power[] {
  const expired: Power[] = [];
  for (const power of Object.keys(timers) as Power[]) {
    if ((timers[power] ?? Infinity) <= tick) {
      endPower(timers, power);
      expired.push(power);
    }
  }
  return expired;
}
