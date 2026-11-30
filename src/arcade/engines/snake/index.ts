import {
  add,
  DIRECTIONS,
  DIRECTION_VECTOR,
  opposite,
  randomIndex,
} from '../shared/index.ts';
import type {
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
  finish,
  initialState,
  loseLife,
  nextLevel,
  score,
} from '../shared/runtime.ts';

/** This engine uses a fixed 24×18 grid and one life. */
export type Options = Record<string, never>;

/** Directions are buffered until the next grid move. Reversals are ignored. */
export type Actions = DirectionActions;

export type Power = 'slow' | 'ghost' | 'double';

/** All positions are unit-cell top-left coordinates. The body is ordered head first. */
export interface State extends GameState {
  body: Vec[];
  direction: Direction;
  queuedDirection: Direction;
  moveTicks: number;
  foodsEaten: number;
  food: Vec | null;
  pickup: { position: Vec; power: Power; disappearsAt: number } | null;
  powers: PowerTimers<Power>;
}

export type Event = GameEvent<Power, 'eat' | 'pickup' | 'crash'>;

const POWERS: readonly Power[] = ['slow', 'ghost', 'double'];
const same = (a: Vec, b: Vec): boolean => a.x === b.x && a.y === b.y;

function emptyCell(state: State): Vec | null {
  const occupied = new Set(
    state.body.map(({ x, y }) => y * state.world.width + x),
  );
  const open: Vec[] = [];
  for (let y = 0; y < state.world.height; y++) {
    for (let x = 0; x < state.world.width; x++) {
      const cell = { x, y };
      if (
        !occupied.has(y * state.world.width + x) &&
        (!state.food || !same(cell, state.food)) &&
        (!state.pickup || !same(cell, state.pickup.position))
      )
        open.push(cell);
    }
  }
  return open.length ? open[randomIndex(state.rng, open.length)]! : null;
}

/** Food scores 10 and grants a level every five pieces. Clearing the grid ends the game. */
export function createGame(options: Options = {}, seed = 0): State {
  void options;
  const state: State = {
    ...initialState({ width: 24, height: 18 }, seed, 1),
    body: [
      { x: 12, y: 9 },
      { x: 11, y: 9 },
      { x: 10, y: 9 },
    ],
    direction: 'right',
    queuedDirection: 'right',
    moveTicks: 0,
    foodsEaten: 0,
    food: null,
    pickup: null,
    powers: {},
  };
  state.food = emptyCell(state);
  return state;
}

/**
 * Every third food spawns a random pickup for eight seconds, replacing any uncollected pickup.
 * Slow doubles the ticks between moves for six seconds. Ghost ignores the body for five seconds.
 * Double doubles food points for eight seconds. Different powers coexist and repeats refresh.
 */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  expire(state, state.powers, events);
  if (state.pickup && state.pickup.disappearsAt <= state.tick)
    state.pickup = null;
  const direction = DIRECTIONS.find(
    (candidate) => actions[candidate] && !opposite(candidate, state.direction),
  );
  if (direction) state.queuedDirection = direction;
  const interval = Math.max(
    3,
    12 - Math.floor((state.body.length - 3) / 2) - (state.level - 1),
  );
  if (++state.moveTicks < interval * (state.powers.slow === undefined ? 1 : 2))
    return events;

  state.moveTicks = 0;
  state.direction = state.queuedDirection;
  const head = add(state.body[0]!, DIRECTION_VECTOR[state.direction]);
  const eats = state.food !== null && same(head, state.food);
  const bodyLength = state.body.length - (eats ? 0 : 1);
  if (
    head.x < 0 ||
    head.x >= state.world.width ||
    head.y < 0 ||
    head.y >= state.world.height ||
    (state.powers.ghost === undefined &&
      state.body.some((cell, i) => i < bodyLength && same(cell, head)))
  ) {
    events.push({ type: 'sound', cue: 'crash' });
    loseLife(state, events);
    return events;
  }

  state.body.unshift(head);
  if (!eats) state.body.pop();
  if (state.pickup && same(head, state.pickup.position)) {
    const { power } = state.pickup;
    const durations = { slow: 360, ghost: 300, double: 480 };
    activate(state, state.powers, events, power, durations[power]);
    events.push({ type: 'sound', cue: 'pickup' });
    state.pickup = null;
  }
  if (eats) {
    score(state, events, state.powers.double === undefined ? 10 : 20);
    events.push({ type: 'sound', cue: 'eat' });
    if (++state.foodsEaten % 5 === 0) nextLevel(state, events);
    state.food = null;
    if (
      state.foodsEaten % 3 === 0 ||
      state.body.length >= state.world.width * state.world.height - 1
    ) {
      state.pickup = null;
    }
    state.food = emptyCell(state);
    if (!state.food) finish(state, events);
    else if (state.foodsEaten % 3 === 0) {
      const position = emptyCell(state);
      const power = POWERS[randomIndex(state.rng, POWERS.length)]!;
      if (position)
        state.pickup = { position, power, disappearsAt: state.tick + 480 };
    }
  }
  return events;
}
