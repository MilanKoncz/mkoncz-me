import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { breakout } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

function aim(
  state: breakout.State,
  x: number,
  y: number,
  vy: number,
): breakout.Ball {
  const ball = state.balls[0]!;
  ball.docked = false;
  ball.position = { x, y };
  ball.velocity = { x: 0, y: vy };
  return ball;
}

test('breakout: starts with a docked ball that follows the paddle until served', () => {
  const state = breakout.createGame({}, 23);
  assertStart(state, 300, 240, 3);
  const ball = state.balls[0]!;
  ok(ball.docked);
  ok(state.bricks.length > 20);
  breakout.step(state, { left: true });
  strictEqual(ball.position.x, state.paddle.x + state.paddle.width / 2);
  ok(
    breakout
      .step(state, { launch: true })
      .some((event) => event.type === 'sound' && event.cue === 'serve'),
  );
  ok(!ball.docked && ball.velocity.y < 0);
});

test('breakout: opposite paddle edges bounce the ball in opposite directions', () => {
  for (const side of [-1, 1]) {
    const state = breakout.createGame();
    const { x, width, y } = state.paddle;
    const ball = aim(state, x + width / 2 + side * 18, y - 4, 3.1);
    const events = breakout.step(state, {});
    ok(ball.velocity.y < 0);
    strictEqual(Math.sign(ball.velocity.x), side);
    ok(
      events.some((event) => event.type === 'sound' && event.cue === 'bounce'),
    );
  }
});

test('breakout: bricks can take multiple hits, score, drop a pickup and advance the layout', () => {
  const state = breakout.createGame();
  const brick = { x: 40, y: 50, height: 8, width: 20, hp: 2, maxHp: 2 };
  state.bricks = [brick];
  state.bricksDestroyed = 4;
  const ball = aim(state, 50, 65, -6);
  const first = breakout.step(state, {});
  ok(first.some((event) => event.type === 'scoreChanged' && event.delta === 5));
  strictEqual(brick.hp, 1);
  ok(ball.velocity.y > 0);
  aim(state, 50, 65, -6);
  const last = breakout.step(state, {});
  ok(last.some((event) => event.type === 'scoreChanged' && event.delta === 25));
  ok(last.some((event) => event.type === 'levelUp' && event.level === 2));
  ok(state.bricks.some(({ maxHp }) => maxHp > 1));
  strictEqual(state.pickups.length, 1);
  ok(state.balls[0]?.docked);
});

test('breakout: losing the last ball costs one life and docks a replacement', () => {
  const state = breakout.createGame();
  aim(state, 40, 242, 4);
  ok(
    breakout
      .step(state, {})
      .some((event) => event.type === 'lifeLost' && event.lives === 2),
  );
  ok(state.balls[0]?.docked);
  state.lives = 1;
  aim(state, 40, 242, 4);
  ok(breakout.step(state, {}).some((event) => event.type === 'gameOver'));
});

for (const [power, duration] of [
  ['multiball', 600],
  ['wide', 600],
  ['laser', 480],
] as const) {
  test(`breakout: ${power} starts, takes effect and expires at its deadline`, () => {
    const state = breakout.createGame();
    state.pickups.push({
      x: 150,
      y: state.paddle.y,
      width: 8,
      height: 8,
      power,
    });
    ok(
      breakout
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpStarted' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], state.tick + duration);
    if (power === 'multiball') {
      strictEqual(state.balls.length, 3);
      strictEqual(state.balls.filter((ball) => ball.temporary).length, 2);
      const promoted = structuredClone(state);
      aim(promoted, 40, 242, 4);
      breakout.step(promoted, {});
      strictEqual(promoted.lives, 3);
      strictEqual(promoted.balls.filter((ball) => !ball.temporary).length, 1);
    } else if (power === 'wide') {
      strictEqual(state.paddle.width, 72);
      strictEqual(state.paddle.x + state.paddle.width / 2, 150);
    } else {
      breakout.step(state, { fire: true });
      strictEqual(state.lasers.length, 2);
    }
    state.tick = state.powers[power]! - 2;
    ok(
      !breakout.step(state, {}).some((event) => event.type === 'powerUpEnded'),
    );
    ok(
      breakout
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], undefined);
    strictEqual(state.balls.length, 1);
    strictEqual(state.paddle.width, 44);
    deepStrictEqual(
      breakout
        .step(state, { fire: true })
        .filter((event) => event.type === 'sound'),
      [],
    );
  });
}

test('breakout: paddle, serves, and brick impacts replay identically over 600 ticks', () => {
  assertReplay(
    () => breakout.createGame({}, 122),
    breakout.step,
    (_, state) => {
      const ball = state.balls[0];
      const offset = ball
        ? ball.position.x - state.paddle.x - state.paddle.width / 2
        : 0;
      return { launch: true, fire: true, left: offset < -8, right: offset > 8 };
    },
  );
});
