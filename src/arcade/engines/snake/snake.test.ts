import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { snake } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

test('snake: starts with three segments and food on an empty tile', () => {
  const state = snake.createGame({}, 47);
  assertStart(state, 24, 18, 1);
  strictEqual(state.body.length, 3);
  strictEqual(state.direction, 'right');
  ok(state.food);
  ok(!state.body.some(({ x, y }) => x === state.food?.x && y === state.food.y));
});

test('snake: reversals are ignored and food grows and scores, speeding up at the next level', () => {
  const state = snake.createGame();
  state.food = { x: 13, y: 9 };
  state.foodsEaten = 4;
  for (let i = 0; i < 11; i++) snake.step(state, { left: true });
  deepStrictEqual(state.body[0], { x: 12, y: 9 });
  const events = snake.step(state, { left: true });
  deepStrictEqual(state.body[0], { x: 13, y: 9 });
  strictEqual(state.body.length, 4);
  deepStrictEqual(
    events.filter(({ type }) => type !== 'sound'),
    [
      { type: 'scoreChanged', score: 10, delta: 10 },
      { type: 'levelUp', level: 2 },
    ],
  );
  state.food = { x: 0, y: 0 };
  for (let i = 0; i < 11; i++) snake.step(state, {});
  deepStrictEqual(state.body[0], { x: 14, y: 9 });
});

test('snake: walls end the game and holding pause toggles only once', () => {
  const state = snake.createGame();
  state.body = [
    { x: 23, y: 9 },
    { x: 22, y: 9 },
    { x: 21, y: 9 },
  ];
  state.moveTicks = 11;
  deepStrictEqual(snake.step(state, { pause: true }), []);
  deepStrictEqual(snake.step(state, { pause: true }), []);
  strictEqual(state.tick, 0);
  snake.step(state, {});
  const events = snake.step(state, { pause: true });
  ok(events.some((event) => event.type === 'lifeLost' && event.lives === 0));
  ok(events.some((event) => event.type === 'gameOver'));
  strictEqual(state.gameOver, true);
});

test('snake: the third food spawns a separate pickup cell', () => {
  const state = snake.createGame({}, 12);
  state.foodsEaten = 2;
  state.moveTicks = 11;
  state.food = { x: 13, y: 9 };
  snake.step(state, {});
  ok(state.pickup);
  ok(state.food);
  ok(
    state.pickup.position.x !== state.food.x ||
      state.pickup.position.y !== state.food.y,
  );
  strictEqual(state.pickup.disappearsAt, state.tick + 480);
});

for (const [power, duration] of [
  ['slow', 360],
  ['ghost', 300],
  ['double', 480],
] as const) {
  test(`snake: ${power} starts, takes effect and expires at its deadline`, () => {
    const state = snake.createGame();
    state.food = { x: 0, y: 0 };
    state.pickup = { position: { x: 13, y: 9 }, power, disappearsAt: 500 };
    state.moveTicks = 11;
    ok(
      snake
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpStarted' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], state.tick + duration);
    if (power === 'slow') {
      for (let i = 0; i < 12; i++) snake.step(state, {});
      deepStrictEqual(state.body[0], { x: 13, y: 9 });
    } else if (power === 'ghost') {
      state.body = [
        { x: 5, y: 5 },
        { x: 5, y: 6 },
        { x: 6, y: 6 },
        { x: 6, y: 5 },
        { x: 6, y: 4 },
      ];
      state.direction = 'up';
      state.queuedDirection = 'up';
      state.moveTicks = 11;
      const without = structuredClone(state);
      without.powers = {};
      snake.step(without, { right: true });
      strictEqual(without.gameOver, true);
      snake.step(state, { right: true });
      strictEqual(state.gameOver, false);
      deepStrictEqual(state.body[0], { x: 6, y: 5 });
    } else {
      state.food = { x: 14, y: 9 };
      state.moveTicks = 11;
      snake.step(state, {});
      strictEqual(state.score, 20);
    }
    state.tick = state.powers[power]! - 2;
    state.moveTicks = 0;
    deepStrictEqual(snake.step(state, {}), []);
    ok(
      snake
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], undefined);
  });
}

test('snake: movement and food replay identically over 600 ticks', () => {
  assertReplay(
    () => snake.createGame({}, 27),
    snake.step,
    (_, state) => {
      const head = state.body[0]!;
      if (head.x === 20 && head.y === 9 && state.direction === 'right')
        return { down: true };
      if (head.x === 20 && head.y === 14) return { left: true };
      if (head.x === 3 && head.y === 14) return { up: true };
      if (head.x === 3 && head.y === 9) return { right: true };
      return {};
    },
  );
});
