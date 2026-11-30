import { createRng, endPower, expirePowers, startPower } from './index.ts';
import type {
  GameEvent,
  GameState,
  PauseAction,
  PowerTimers,
  Size,
} from './index.ts';

export function initialState(
  world: Size,
  seed: number,
  lives: number,
): GameState {
  return {
    world,
    rng: createRng(seed),
    score: 0,
    lives,
    level: 1,
    paused: false,
    gameOver: false,
    tick: 0,
    pauseHeld: false,
  };
}

export function beginTick(state: GameState, actions: PauseAction): boolean {
  if (state.gameOver) return false;
  if (actions.pause && !state.pauseHeld) state.paused = !state.paused;
  state.pauseHeld = actions.pause === true;
  if (state.paused) return false;
  state.tick += 1;
  return true;
}

export function score<P extends string, S extends string>(
  state: GameState,
  events: GameEvent<P, S>[],
  delta: number,
): void {
  state.score += delta;
  events.push({ type: 'scoreChanged', score: state.score, delta });
}

export function nextLevel<P extends string, S extends string>(
  state: GameState,
  events: GameEvent<P, S>[],
): void {
  state.level += 1;
  events.push({ type: 'levelUp', level: state.level });
}

export function finish<P extends string, S extends string>(
  state: GameState,
  events: GameEvent<P, S>[],
): void {
  state.gameOver = true;
  events.push({ type: 'gameOver', score: state.score });
}

export function loseLife<P extends string, S extends string>(
  state: GameState,
  events: GameEvent<P, S>[],
): void {
  state.lives -= 1;
  events.push({ type: 'lifeLost', lives: state.lives });
  if (state.lives === 0) finish(state, events);
}

export function activate<P extends string, S extends string>(
  state: GameState,
  powers: PowerTimers<P>,
  events: GameEvent<P, S>[],
  power: P,
  duration: number,
): void {
  startPower(powers, power, state.tick, duration);
  events.push({ type: 'powerUpStarted', power });
}

export function expire<P extends string, S extends string>(
  state: GameState,
  powers: PowerTimers<P>,
  events: GameEvent<P, S>[],
): void {
  for (const power of expirePowers(powers, state.tick))
    events.push({ type: 'powerUpEnded', power });
}

export function consume<P extends string, S extends string>(
  powers: PowerTimers<P>,
  events: GameEvent<P, S>[],
  power: P,
): boolean {
  if (!endPower(powers, power)) return false;
  events.push({ type: 'powerUpEnded', power });
  return true;
}
