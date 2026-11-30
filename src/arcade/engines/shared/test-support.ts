import { deepStrictEqual, strictEqual } from 'node:assert';
import type { GameState } from './index.ts';

export function assertStart(
  state: GameState,
  width: number,
  height: number,
  lives: number,
): void {
  deepStrictEqual(state.world, { width, height });
  strictEqual(state.level, 1);
  strictEqual(state.score, 0);
  strictEqual(state.lives, lives);
  strictEqual(state.tick, 0);
  strictEqual(state.paused, false);
  strictEqual(state.gameOver, false);
  deepStrictEqual(JSON.parse(JSON.stringify(state)), state);
}

export function assertReplay<S, A, E>(
  create: () => S,
  step: (state: S, actions: A) => E,
  input: (tick: number, state: S) => A,
): void {
  const left = create();
  let right = create();
  for (let i = 0; i < 600; i++) {
    const actions = input(i, left);
    deepStrictEqual(step(left, actions), step(right, actions));
    if (i === 299) right = JSON.parse(JSON.stringify(right)) as S;
  }
  deepStrictEqual(left, right);
}
