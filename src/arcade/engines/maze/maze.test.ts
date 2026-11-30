import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { maze, wrap } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

test('maze: the player steps every 28/3 ticks on average, as 9, 9 and 10', () => {
  const state = maze.createGame();
  state.chasers.forEach((chaser) => (chaser.respawnAt = 1e9));
  const moves: number[] = [];
  let due = state.playerMoveAt;
  for (let i = 0; i < 300; i++) {
    maze.step(state, { left: true });
    if (state.playerMoveAt !== due) {
      moves.push(state.tick);
      due = state.playerMoveAt;
    }
  }
  const gaps = moves.slice(1).map((tick, i) => tick - moves[i]!);
  ok(
    gaps.every((gap) => gap === 9 || gap === 10),
    gaps.join(' '),
  );
  const average = (moves.at(-1)! - moves[0]!) / gaps.length;
  ok(Math.abs(average - 28 / 3) < 0.1, String(average));
  strictEqual(maze.TUNING.player, 28 / 3);
});

test('maze: chasers take a full period after a long wait, never two steps in a row', () => {
  const state = maze.createGame();
  state.invulnerableUntil = 1e9;
  state.tick = 1000;
  state.chaserMoveAt = 400;
  maze.step(state, {});
  const period = (13 - state.level) * (4 / 3);
  ok(Math.abs(state.chaserMoveAt - state.tick - period) < 1e-9);
});

test('maze: all pellets and chaser spawns are reachable from the player start', () => {
  const state = maze.createGame();
  assertStart(state, 21, 15, 3);
  deepStrictEqual(
    state.chasers.map(({ kind }) => kind),
    ['direct', 'ambush', 'patrol', 'erratic'],
  );
  strictEqual(state.pellets.filter(({ energy }) => energy).length, 4);
  const key = (x: number, y: number) => `${Math.floor(x)},${Math.floor(y)}`;
  const blocked = new Set(state.walls.map(({ x, y }) => key(x, y)));
  const start = state.player.position;
  const seen = new Set([key(start.x, start.y)]);
  const queue = [start];
  for (const { x, y } of queue) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { x: wrap(x + dx, state.world.width), y: y + dy };
      const cell = key(next.x, next.y);
      if (blocked.has(cell) || seen.has(cell)) continue;
      seen.add(cell);
      queue.push(next);
    }
  }
  for (const { position } of [...state.pellets, ...state.chasers])
    ok(seen.has(key(position.x, position.y)));
});

test('maze: walls stop movement and the side tunnel wraps', () => {
  const state = maze.createGame();
  const before = state.player.position;
  maze.step(state, { down: true });
  deepStrictEqual(state.player.position, before);
  state.player.position = { x: 0.5, y: 7.5 };
  state.playerMoveAt = 2;
  const events = maze.step(state, { left: true });
  deepStrictEqual(state.player.position, { x: 20.5, y: 7.5 });
  ok(
    events.some((event) => event.type === 'scoreChanged' && event.score === 10),
  );
});

test('maze: clearing the last pellet refills the maze and advances the level', () => {
  const state = maze.createGame();
  const initialCount = state.pellets.length;
  state.pellets = [
    { position: { x: 11.5, y: 13.5 }, energy: false, radius: 0.09 },
  ];
  const events = maze.step(state, { right: true });
  ok(events.some((event) => event.type === 'levelUp' && event.level === 2));
  strictEqual(state.pellets.length, initialCount);
  deepStrictEqual(state.player.position, { x: 10.5, y: 13.5 });
});

test('maze: chasers leave the pen one after another', () => {
  const state = maze.createGame();
  const releases = state.chasers.map((chaser) => chaser.respawnAt);
  deepStrictEqual(
    releases,
    [...releases].sort((a, b) => a - b),
  );
  strictEqual(new Set(releases).size, releases.length);
  for (let i = 0; i < 30; i++) maze.step(state, {});
  for (const chaser of state.chasers)
    deepStrictEqual(chaser.position, chaser.spawn);
});

test('maze: a chaser collision costs one life and resets actors with grace', () => {
  const state = maze.createGame();
  state.chasers[0]!.respawnAt = 0;
  state.chasers[0]!.position = { ...state.player.position };
  const events = maze.step(state, {});
  ok(events.some((event) => event.type === 'lifeLost' && event.lives === 2));
  ok(state.invulnerableUntil > state.tick);
  deepStrictEqual(state.chasers[0]!.position, state.chasers[0]!.spawn);
});

test('maze: every 24th pellet alternates speed and freeze pickups', () => {
  for (const [count, power] of [
    [23, 'speed'],
    [47, 'freeze'],
  ] as const) {
    const state = maze.createGame();
    state.pelletsEaten = count;
    maze.step(state, { right: true });
    strictEqual(state.pickups[0]?.power, power);
    strictEqual(state.pickups[0]?.disappearsAt, state.tick + 600);
  }
});

for (const [power, duration] of [
  ['energy', 480],
  ['speed', 560],
  ['freeze', 240],
] as const) {
  test(`maze: ${power} starts, takes effect and expires at its deadline`, () => {
    const state = maze.createGame();
    if (power === 'energy') {
      state.pellets.push({
        position: state.player.position,
        energy: true,
        radius: 0.23,
      });
      state.chasers[0]!.respawnAt = 0;
      state.chasers[0]!.position = state.player.position;
    } else {
      state.pickups.push({
        position: state.player.position,
        radius: 0.27,
        power,
        disappearsAt: 600,
      });
    }
    ok(
      maze
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpStarted' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], state.tick + duration);
    if (power === 'energy') {
      strictEqual(state.score, 250);
      ok(state.chasers[0]!.respawnAt > state.tick);
      strictEqual(state.lives, 3);
    } else if (power === 'speed') {
      state.playerMoveAt = state.tick + 1;
      maze.step(state, { right: true });
      ok(Math.abs(state.playerMoveAt - state.tick - 16 / 3) < 1e-9);
    } else {
      const before = structuredClone(state.chasers);
      state.chaserMoveAt = state.tick + 1;
      maze.step(state, {});
      deepStrictEqual(state.chasers, before);
    }
    state.tick = state.powers[power]! - 2;
    state.chaserMoveAt = state.tick + 20;
    state.playerMoveAt = state.tick + 20;
    deepStrictEqual(maze.step(state, {}), []);
    ok(
      maze
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], undefined);
  });
}

test('maze: pathing and erratic chaser movement replay identically over 600 ticks', () => {
  assertReplay(
    () => maze.createGame({}, 52),
    maze.step,
    (tick) => ({
      right: tick % 52 < 13,
      up: tick % 52 >= 13 && tick % 52 < 26,
      left: tick % 52 >= 26 && tick % 52 < 39,
      down: tick % 52 >= 39,
    }),
  );
});
