import { randomIndex } from '../shared/index.ts';
import type { GameEvent, GameState, PauseAction } from '../shared/index.ts';
import {
  beginTick,
  initialState,
  loseLife,
  nextLevel,
  score,
} from '../shared/runtime.ts';

export type Mark = 'human' | 'computer';
export type BoardResult = Mark | 'draw' | null;
export type Difficulty = 'easy' | 'medium' | 'hard';

/**
 * Defaults to medium. The human opens each round. Easy picks a seeded random legal move.
 * Medium rates moves by board control and open lines. Hard uses iterative alpha-beta minimax
 * with a fixed number of generated positions per level. A proven win ends the search early.
 */
export interface Options {
  difficulty?: Difficulty;
}

/** Board and cell indices are both row-major from 0 to 8. */
export interface Move {
  board: number;
  cell: number;
}

/** Submit a move on the human's turn. Invalid moves are ignored. */
export interface Actions extends PauseAction {
  move?: Move;
}

/** The board's top-left position is (board index % 3 × 3, floor(board index / 3) × 3). */
export interface Board {
  cells: (Mark | null)[];
  result: BoardResult;
}

export interface Position {
  boards: Board[];
  /** Null permits a move in any unfinished board. */
  forcedBoard: number | null;
  turn: Mark;
  result: BoardResult;
}

/** The 9×9 world has unit cells. A completed round is shown until a valid opening move. */
export interface State extends GameState, Position {
  difficulty: Difficulty;
}

export type Event = GameEvent<
  never,
  'place' | 'board' | 'roundWin' | 'roundLoss' | 'roundDraw'
>;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

const other = (mark: Mark): Mark => (mark === 'human' ? 'computer' : 'human');

function result(cells: readonly BoardResult[]): BoardResult {
  for (const [a, b, c] of LINES) {
    const mark = cells[a];
    if (
      (mark === 'human' || mark === 'computer') &&
      mark === cells[b] &&
      mark === cells[c]
    )
      return mark;
  }
  return cells.includes(null) ? null : 'draw';
}

function opening(): Position {
  return {
    boards: Array.from({ length: 9 }, () => ({
      cells: Array<Mark | null>(9).fill(null),
      result: null,
    })),
    forcedBoard: null,
    turn: 'human',
    result: null,
  };
}

/** Starts a three-life match. Board wins score 10 and round wins score 100 and advance the level. */
export function createGame(options: Options = {}, seed = 0): State {
  return {
    ...initialState({ width: 9, height: 9 }, seed, 3),
    ...opening(),
    difficulty: options.difficulty ?? 'medium',
  };
}

/**
 * The boards the player to move may play in: the forced one, or every unfinished board when the move
 * is free (the matching board is won or full). None once the round is over.
 */
export function playableBoards(position: Position): number[] {
  if (position.result !== null) return [];
  const boards: number[] = [];
  position.boards.forEach((board, index) => {
    if (
      board.result === null &&
      (position.forcedBoard === null || position.forcedBoard === index)
    )
      boards.push(index);
  });
  return boards;
}

/** Lists all currently playable moves. Completed rounds have no legal moves. */
export function legalMoves(position: Position): Move[] {
  const moves: Move[] = [];
  for (const index of playableBoards(position)) {
    position.boards[index]!.cells.forEach((mark, cell) => {
      if (mark === null) moves.push({ board: index, cell });
    });
  }
  return moves;
}

function play(position: Position, move: Move): Position {
  const cells = [...position.boards[move.board]!.cells];
  cells[move.cell] = position.turn;
  const boards = [...position.boards];
  boards[move.board] = { cells, result: result(cells) };
  return {
    boards,
    forcedBoard: boards[move.cell]!.result === null ? move.cell : null,
    turn: other(position.turn),
    result: result(boards.map((board) => board.result)),
  };
}

function lineValue(
  cells: readonly BoardResult[],
  weights: readonly number[],
): number {
  let value = 0;
  for (const line of LINES) {
    let human = 0;
    let computer = 0;
    let closed = false;
    for (const index of line) {
      const mark = cells[index];
      if (mark === 'human') human++;
      if (mark === 'computer') computer++;
      if (mark === 'draw') closed = true;
    }
    if (!closed && human === 0) value += weights[computer]!;
    if (!closed && computer === 0) value -= weights[human]!;
  }
  return value;
}

const WIN_VALUE = 100_000;

interface Search {
  remaining: number;
  globalWeights: readonly number[];
  boardValues: WeakMap<Board, number>;
}

interface RatedMove {
  move: Move;
  position: Position;
  value: number;
}

function evaluate(position: Position, search: Search): number {
  let value = lineValue(
    position.boards.map((board) => board.result),
    search.globalWeights,
  );
  for (const board of position.boards) {
    if (board.result === 'computer') value += 32;
    else if (board.result === 'human') value -= 32;
    else if (board.result === null) {
      let local = search.boardValues.get(board);
      if (local === undefined) {
        local = lineValue(board.cells, [0, 1, 4, 0]);
        if (board.cells[4] === 'computer') local += 2;
        if (board.cells[4] === 'human') local -= 2;
        search.boardValues.set(board, local);
      }
      value += local;
    }
  }
  return value;
}

function terminalValue(position: Position, ply: number): number | null {
  if (position.result === 'computer') return WIN_VALUE - ply;
  if (position.result === 'human') return ply - WIN_VALUE;
  return position.result === 'draw' ? 0 : null;
}

function rankedMoves(
  position: Position,
  moves: Move[],
  ply: number,
  search: Search,
): RatedMove[] {
  const sign = position.turn === 'computer' ? 1 : -1;
  const ranked = moves.map((move) => {
    const child = play(position, move);
    const value = terminalValue(child, ply) ?? evaluate(child, search);
    return { move, position: child, value };
  });
  return ranked.sort((a, b) => sign * (b.value - a.value));
}

function minimax(
  node: RatedMove,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  search: Search,
): number {
  if (node.position.result !== null || depth === 0) return node.value;
  const moves = legalMoves(node.position);
  if (search.remaining < moves.length) {
    search.remaining = -1;
    return 0;
  }
  search.remaining -= moves.length;
  const maximizing = node.position.turn === 'computer';
  let value = maximizing ? -Infinity : Infinity;
  for (const child of rankedMoves(node.position, moves, ply + 1, search)) {
    const childValue = minimax(child, depth - 1, ply + 1, alpha, beta, search);
    if (maximizing) {
      value = Math.max(value, childValue);
      alpha = Math.max(alpha, value);
    } else {
      value = Math.min(value, childValue);
      beta = Math.min(beta, value);
    }
    if (alpha >= beta || search.remaining < 0) break;
  }
  return value;
}

function computerMove(state: State): Move {
  const moves = legalMoves(state);
  if (moves.length === 1) return moves[0]!;
  if (state.difficulty === 'easy') {
    return moves[randomIndex(state.rng, moves.length)]!;
  }
  const weight = 24 + Math.min(state.level, 30);
  const search: Search = {
    remaining: 8_000 + Math.min(state.level - 1, 16) * 500,
    globalWeights: [0, weight, 8 * weight, 0],
    boardValues: new WeakMap(),
  };
  const ranked = rankedMoves(state, moves, 1, search);
  let best = ranked[0]!.move;
  if (state.difficulty === 'medium' || ranked[0]!.value === WIN_VALUE - 1)
    return best;

  const remainingCells = state.boards.reduce(
    (count, board) =>
      count +
      (board.result === null
        ? board.cells.filter((mark) => mark === null).length
        : 0),
    0,
  );
  for (let depth = 2; depth <= remainingCells; depth++) {
    let value = -Infinity;
    let candidate = best;
    for (const node of ranked) {
      const rating = minimax(node, depth - 1, 1, value, Infinity, search);
      if (search.remaining < 0) return best;
      if (rating > value) {
        value = rating;
        candidate = node.move;
      }
    }
    best = candidate;
    if (Math.abs(value) >= WIN_VALUE - depth) break;
  }
  return best;
}

/** Plays one side's turn. The computer responds on the next active tick. Draws replay the level. */
export function step(state: State, actions: Actions): Event[] {
  const events: Event[] = [];
  if (!beginTick(state, actions)) return events;
  if (state.result !== null) {
    const next = opening();
    if (!findMove(next, actions.move)) return events;
    Object.assign(state, next);
  }
  const mark = state.turn;
  const move =
    mark === 'computer' ? computerMove(state) : findMove(state, actions.move);
  if (!move) return events;
  Object.assign(state, play(state, move));
  events.push({ type: 'sound', cue: 'place' });
  if (state.boards[move.board]!.result === mark) {
    if (mark === 'human') score(state, events, 10);
    events.push({ type: 'sound', cue: 'board' });
  }
  if (state.result === 'human') {
    score(state, events, 100);
    events.push({ type: 'sound', cue: 'roundWin' });
    nextLevel(state, events);
  } else if (state.result === 'computer') {
    events.push({ type: 'sound', cue: 'roundLoss' });
    loseLife(state, events);
  } else if (state.result === 'draw') {
    events.push({ type: 'sound', cue: 'roundDraw' });
  }
  return events;
}

function findMove(
  position: Position,
  requested: Move | undefined,
): Move | undefined {
  if (!requested) return undefined;
  const { board, cell } = requested;
  const target = position.boards[board];
  if (
    position.result === null &&
    (position.forcedBoard === null || position.forcedBoard === board) &&
    target?.result === null &&
    target.cells[cell] === null
  )
    return requested;
  return undefined;
}
