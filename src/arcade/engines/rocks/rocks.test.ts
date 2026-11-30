import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { length, rocks } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

test('rocks: the ship and the first wave expose world-space outlines', () => {
  const state = rocks.createGame({}, 26);
  assertStart(state, 360, 260, 3);
  deepStrictEqual(state.ship.position, { x: 180, y: 130 });
  strictEqual(state.ship.vertices.length, 4);
  strictEqual(state.rocks.length, 4);
  ok(
    state.rocks.every(
      (rock) => rock.size === 'large' && rock.vertices.length === 9,
    ),
  );
});

test('rocks: thrust creates inertia and the ship wraps at the boundary', () => {
  const state = rocks.createGame();
  state.ship.position = { x: 359.5, y: 80 };
  state.ship.angle = 0;
  state.ship.velocity = { x: 1, y: 0 };
  rocks.step(state, { thrust: true });
  ok(state.ship.position.x < 2);
  ok(state.ship.velocity.x > 1);
  const before = state.ship.position.x;
  const angle = state.ship.angle;
  rocks.step(state, { right: true });
  ok(state.ship.angle > angle);
  ok(state.ship.position.x > before);
  ok(state.ship.velocity.x > 0);
});

test('rocks: large and medium rocks split in two and the last small rock advances the wave', () => {
  const state = rocks.createGame({}, 24);
  state.rocks = [state.rocks[0]!];
  for (const [size, child, points] of [
    ['large', 'medium', 20],
    ['medium', 'small', 50],
    ['small', null, 100],
  ] as const) {
    const rock = state.rocks.find((item) => item.size === size)!;
    state.rocks = [rock];
    state.shots = [
      {
        position: { ...rock.position },
        velocity: { x: 0, y: 0 },
        radius: 1.4,
        expiresAt: state.tick + 10,
        owner: 'player',
      },
    ];
    const events = rocks.step(state, {});
    ok(
      events.some(
        (event) => event.type === 'scoreChanged' && event.delta === points,
      ),
    );
    if (child) {
      strictEqual(state.rocks.length, 2);
      ok(state.rocks.every(({ size }) => size === child));
    } else {
      ok(events.some((event) => event.type === 'levelUp' && event.level === 2));
      strictEqual(state.rocks.length, 5);
      strictEqual(state.pickups.length, 1);
    }
  }
  strictEqual(state.score, 170);
});

test('rocks: the ship starts with a short grace', () => {
  const state = rocks.createGame();
  state.rocks[0]!.position = { ...state.ship.position };
  const events = rocks.step(state, {});
  ok(!events.some((event) => event.type === 'lifeLost'));
  strictEqual(state.lives, 3);
});

test('rocks: seam collisions cost a life and grant a respawn grace period', () => {
  const state = rocks.createGame();
  state.invulnerableUntil = 0;
  state.ship.position = { x: 2, y: 130 };
  state.rocks[0]!.position = { x: 359, y: 130 };
  const events = rocks.step(state, {});
  ok(events.some((event) => event.type === 'lifeLost' && event.lives === 2));
  ok(state.invulnerableUntil > state.tick);
  deepStrictEqual(state.ship.position, { x: 180, y: 130 });
});

test('rocks: hyperspace has successful jumps and failures, and held input fires once', () => {
  let landed = false;
  let failed = false;
  for (let seed = 0; seed < 40; seed++) {
    const state = rocks.createGame({}, seed);
    const events = rocks.step(state, { hyperspace: true });
    ok(events.some((event) => event.type === 'sound' && event.cue === 'jump'));
    strictEqual(state.jumpAt, state.tick + 150);
    if (state.lives === 2) failed = true;
    else if (state.ship.position.x !== 180 || state.ship.position.y !== 130)
      landed = true;
    state.jumpAt = state.tick + 1;
    const held = rocks.step(state, { hyperspace: true });
    ok(!held.some((event) => event.type === 'sound' && event.cue === 'jump'));
  }
  ok(landed && failed);
});

test('rocks: the saucer traverses the world and fires at the ship', () => {
  const state = rocks.createGame();
  state.saucerAt = 1;
  rocks.step(state, {});
  ok(state.saucer);
  strictEqual(state.saucer.vertices.length, 8);
  const x = state.saucer.position.x;
  state.saucer.fireAt = 2;
  const events = rocks.step(state, {});
  ok(state.saucer.position.x !== x);
  ok(
    events.some(
      (event) => event.type === 'sound' && event.cue === 'saucerShoot',
    ),
  );
  ok(
    state.shots.some(
      ({ owner, velocity }) => owner === 'saucer' && length(velocity) > 0,
    ),
  );
});

for (const [power, duration] of [
  ['shield', 720],
  ['spread', 540],
] as const) {
  test(`rocks: ${power} starts, takes effect and expires at its deadline`, () => {
    const state = rocks.createGame();
    state.invulnerableUntil = 0;
    state.pickups.push({
      position: state.ship.position,
      radius: 5,
      power,
      disappearsAt: 600,
    });
    ok(
      rocks
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpStarted' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], state.tick + duration);
    if (power === 'shield') {
      const shielded = structuredClone(state);
      shielded.rocks[0]!.position = shielded.ship.position;
      const events = rocks.step(shielded, {});
      ok(
        events.some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
      );
      strictEqual(shielded.lives, 3);
    } else {
      rocks.step(state, { fire: true });
      strictEqual(state.shots.length, 3);
      strictEqual(
        new Set(state.shots.map(({ velocity }) => velocity.x)).size,
        3,
      );
    }
    state.tick = state.powers[power]! - 2;
    state.saucerAt = state.tick + 30;
    deepStrictEqual(rocks.step(state, {}), []);
    ok(
      rocks
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], undefined);
  });
}

test('rocks: ship, shooting, and jumps replay identically over 600 ticks', () => {
  assertReplay(
    () => rocks.createGame({}, 38),
    rocks.step,
    (tick) => ({
      thrust: tick % 50 < 35,
      right: tick % 66 < 20,
      fire: true,
      hyperspace: tick % 155 === 49,
    }),
  );
});
