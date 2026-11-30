/**
 * Arcade entry point. Each game exports createGame(options, seed) and step(state, actions).
 *
 * States are plain data and can be saved or copied with JSON. Step mutates its state in place
 * and returns ordered events for one 60 Hz tick. Pass an empty action object for idle input.
 * Pausing stops the active tick clock, including all power-up durations. Once gameOver is true,
 * create a new state to restart.
 *
 * All geometry is in world units, with +x right and +y down. Entity interfaces specify whether
 * positions refer to a center or a top-left corner. A caller can use the shared fixed clock to
 * decide how many ticks to run per frame.
 */
export * as ttt from './ttt/index.ts';
export * as snake from './snake/index.ts';
export * as invaders from './invaders/index.ts';
export * as maze from './maze/index.ts';
export * as rocks from './rocks/index.ts';
export * as breakout from './breakout/index.ts';
export * from './shared/index.ts';

import type * as Ttt from './ttt/index.ts';
import type * as Snake from './snake/index.ts';
import type * as Invaders from './invaders/index.ts';
import type * as Maze from './maze/index.ts';
import type * as Rocks from './rocks/index.ts';
import type * as Breakout from './breakout/index.ts';

/** Action records shared by keyboard, touch, and replay input for the corresponding game. */
export interface ActionsByGame {
  ttt: Ttt.Actions;
  snake: Snake.Actions;
  invaders: Invaders.Actions;
  maze: Maze.Actions;
  rocks: Rocks.Actions;
  breakout: Breakout.Actions;
}
