import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { invaders } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

function shot(
  x: number,
  y: number,
  owner: invaders.Shot['owner'] = 'player',
): invaders.Shot {
  return {
    x,
    y,
    owner,
    vx: 0,
    vy: owner === 'player' ? -4.8 : 2,
    width: 2,
    height: 5,
  };
}

test('invaders: starts with a formation, cover, and a centered player', () => {
  const state = invaders.createGame({}, 14);
  assertStart(state, 320, 240, 3);
  ok(state.enemies.length > 20);
  strictEqual(state.cover.length, 12);
  strictEqual(state.player.x + state.player.width / 2, 160);
  ok(state.bonusAt >= 360 && state.bonusAt <= 600);
});

test('invaders: the formation marches, turns, descends, and fires from a front enemy', () => {
  const state = invaders.createGame();
  const enemy = state.enemies[0]!;
  const { x, y } = enemy;
  invaders.step(state, {});
  ok(enemy.x > x);
  strictEqual(enemy.y, y);
  const edge = state.enemies.reduce((a, b) => (a.x > b.x ? a : b));
  edge.x = state.world.width - edge.width - 7;
  state.enemyFireAt = state.tick + 1;
  const events = invaders.step(state, {});
  strictEqual(state.marchDirection, -1);
  strictEqual(enemy.y, y + 9);
  ok(
    events.some(
      (event) => event.type === 'sound' && event.cue === 'enemyShoot',
    ),
  );
  const fired = state.shots.find(({ owner }) => owner === 'enemy')!;
  ok(state.enemies.some(({ width, x }) => x + width / 2 - 1 === fired.x));
});

test('invaders: repeated shots destroy cover and the last enemy advances the wave', () => {
  const state = invaders.createGame();
  const block = state.cover[0]!;
  for (const hp of [1, 0]) {
    state.shots.push(shot(block.x, block.y + 4.8));
    invaders.step(state, {});
    strictEqual(block.hp, hp);
  }
  ok(!state.cover.includes(block));
  state.enemies = [{ x: 120, y: 70, width: 12, height: 8, points: 30 }];
  state.shots.push(shot(124, 74.8));
  const events = invaders.step(state, {});
  ok(
    events.some((event) => event.type === 'scoreChanged' && event.score === 30),
  );
  ok(events.some((event) => event.type === 'levelUp' && event.level === 2));
  ok(state.enemies.length > 1);
  strictEqual(state.cover.length, 12);
});

test('invaders: enemy shots cost a life and the last life ends the game', () => {
  const state = invaders.createGame();
  state.shots.push(shot(state.player.x + 1, state.player.y, 'enemy'));
  ok(
    invaders
      .step(state, {})
      .some((event) => event.type === 'lifeLost' && event.lives === 2),
  );
  ok(state.invulnerableUntil > state.tick);
  state.lives = 1;
  state.invulnerableUntil = 0;
  state.shots.push(shot(state.player.x + 1, state.player.y, 'enemy'));
  ok(invaders.step(state, {}).some((event) => event.type === 'gameOver'));
});

test('invaders: a bonus ship spawns and drops a pickup when shot', () => {
  const state = invaders.createGame();
  state.bonusAt = 1;
  invaders.step(state, {});
  ok(state.bonus);
  state.bonus.x = 100;
  state.shots.push(shot(108, state.bonus.y + 4.8));
  invaders.step(state, {});
  strictEqual(state.bonus, null);
  strictEqual(state.score, 100);
  strictEqual(state.pickups.length, 1);
});

for (const [power, duration] of [
  ['triple', 480],
  ['shield', 600],
  ['rapid', 420],
] as const) {
  test(`invaders: ${power} starts, takes effect and expires at its deadline`, () => {
    const state = invaders.createGame();
    state.pickups.push({
      x: state.player.x,
      y: state.player.y,
      width: 8,
      height: 8,
      power,
    });
    ok(
      invaders
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpStarted' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], state.tick + duration);
    if (power === 'shield') {
      const shielded = structuredClone(state);
      shielded.shots.push(
        shot(shielded.player.x + 1, shielded.player.y, 'enemy'),
      );
      const events = invaders.step(shielded, {});
      ok(
        events.some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
      );
      strictEqual(shielded.lives, 3);
    } else {
      invaders.step(state, { fire: true });
      strictEqual(state.shots.length, power === 'triple' ? 3 : 1);
      strictEqual(state.fireAt - state.tick, power === 'rapid' ? 6 : 18);
    }
    state.tick = state.powers[power]! - 2;
    state.enemyFireAt = state.tick + 20;
    state.bonusAt = state.tick + 20;
    deepStrictEqual(invaders.step(state, {}), []);
    ok(
      invaders
        .step(state, {})
        .some(
          (event) => event.type === 'powerUpEnded' && event.power === power,
        ),
    );
    strictEqual(state.powers[power], undefined);
  });
}

test('invaders: marching and firing replay identically over 600 ticks', () => {
  assertReplay(
    () => invaders.createGame({}, 78),
    invaders.step,
    (tick) => ({
      fire: true,
      left: tick % 150 < 75,
      right: tick % 150 >= 75,
    }),
  );
});
