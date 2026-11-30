/** What the cabinet needs from a game. Each game in src/arcade/games/ provides one cartridge. */
import type { GameId } from '../names';
import type { Pen } from './pen';

/** The buttons a player can hold. Keyboard and touch both map onto these. */
export type Button =
  'up' | 'down' | 'left' | 'right' | 'fire' | 'jump' | 'select';

export interface Input {
  /** Buttons held during this tick. */
  held: ReadonlySet<Button>;
  /** Buttons pressed since the last tick (rising edges). */
  pressed: ReadonlySet<Button>;
}

/** The engine fields every game shares. */
export interface Status {
  score: number;
  lives: number;
  level: number;
  gameOver: boolean;
  tick: number;
}

/** Engine events the cabinet reacts to. Others are ignored. */
export type Signal =
  | { type: 'scoreChanged'; score: number; delta: number }
  | { type: 'lifeLost'; lives: number }
  | { type: 'levelUp'; level: number }
  | { type: 'powerUpStarted' | 'powerUpEnded'; power: string }
  | { type: 'gameOver'; score: number }
  | { type: 'sound'; cue: string };

/** A booster on the HUD: its name and the share of its time left (1 to 0). */
export interface Booster {
  name: string;
  left: number;
}

/** One running game. */
export interface Session {
  readonly status: Status;
  /** Advances one fixed tick of 1/60 s. */
  step(input: Input): readonly Signal[];
  /** Runs decoration (debris) on after the game has ended, one tick at a time. */
  settle?(): void;
  /** Draws the current state in logical pixels of the cartridge's view. */
  draw(pen: Pen): void;
  boosters(): Booster[];
  /** A tap or click on the playfield, in logical pixels. */
  point?(x: number, y: number): void;
  /** A short line under the playfield, e.g. whose turn it is. touch: the player uses the on-screen controls. */
  caption?(touch: boolean): string;
  /** Something to tell a screen reader, once: returns it and forgets it. */
  news?(): string | undefined;
}

/** On-screen controls for touch: a cross, paddle buttons, or ship controls. None for games played by tapping. */
export type Pad = 'cross' | 'paddle' | 'ship' | 'none';

export interface Choice {
  label: string;
  options: readonly { value: string; label: string }[];
  initial: string;
}

export interface Cartridge {
  id: GameId;
  /** Logical size of the playfield in pixels. */
  view: { width: number; height: number };
  pad: Pad;
  /** Shown on the start screen: which key does what. */
  keys: readonly { keys: string; does: string }[];
  /** How touch works, if it differs from the pad. */
  touch?: string;
  /** The rules in a few short lines: shown on the start screen and behind "How to play". */
  rules?: readonly string[];
  /** Names of the boosters, for the start screen. */
  boosters: readonly string[];
  choice?: Choice;
  /** Other names for the lives and level counters, where they mean something else in this game. */
  labels?: { lives?: string; level?: string };
  start(seed: number, choice?: string): Session;
}
