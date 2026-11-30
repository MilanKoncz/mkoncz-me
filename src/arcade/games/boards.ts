/**
 * Ultimate tic tac toe against the computer. Nine boards in one: the cell you play sends the computer
 * to the matching board. Boards you may play in carry registration marks at their corners.
 * Crosses are yours (blue), rings the computer's.
 */
import {
  createGame,
  step,
  type Difficulty,
  type Move,
  type State,
} from '../engines/ttt/index.ts';
import type { Pen } from '../shell/pen';
import type { Cartridge, Session } from '../shell/types';

const VIEW = 480;
const CELL = 44;
const BOARD = CELL * 3;
const GAP = 14;
const ORIGIN = (VIEW - (BOARD * 3 + GAP * 2)) / 2;
/** The computer waits a moment before it answers, so each move can be seen. */
const THINK_TICKS = 32;

const boardX = (board: number): number => ORIGIN + (board % 3) * (BOARD + GAP);
const boardY = (board: number): number =>
  ORIGIN + Math.floor(board / 3) * (BOARD + GAP);
const POSITIONS = [
  'top left',
  'top',
  'top right',
  'left',
  'centre',
  'right',
  'bottom left',
  'bottom',
  'bottom right',
];

function cross(pen: Pen, x: number, y: number, r: number): void {
  pen.line(x - r, y - r, x + r, y + r, 'accent');
  pen.line(x + r, y - r, x - r, y + r, 'accent');
}

function playable(state: State, board: number): boolean {
  return (
    state.result === null &&
    state.turn === 'human' &&
    state.boards[board]?.result === null &&
    (state.forcedBoard === null || state.forcedBoard === board)
  );
}

function session(seed: number, difficulty: Difficulty): Session {
  const state: State = createGame({ difficulty }, seed);
  /** Keyboard cursor on the 9 × 9 grid of cells. */
  const cursor = { x: 4, y: 4 };
  let wanted: Move | undefined;
  let waited = 0;
  let usedKeys = false;
  let news: string | undefined;
  const cellName = (gx: number, gy: number): string => {
    const { board, cell } = toMove(gx, gy);
    const mark = state.boards[board]?.cells[cell];
    const what =
      mark === 'human'
        ? 'your cross'
        : mark === 'computer'
          ? 'a ring'
          : 'empty';
    const name = `${POSITIONS[board]} board, ${POSITIONS[cell]} cell, ${what}.`;
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  const toMove = (gx: number, gy: number): Move => ({
    board: Math.floor(gy / 3) * 3 + Math.floor(gx / 3),
    cell: (gy % 3) * 3 + (gx % 3),
  });

  return {
    status: state,
    step(input) {
      const p = input.pressed;
      if (p.has('left') || p.has('right') || p.has('up') || p.has('down'))
        usedKeys = true;
      if (p.has('left')) cursor.x = (cursor.x + 8) % 9;
      if (p.has('right')) cursor.x = (cursor.x + 1) % 9;
      if (p.has('up')) cursor.y = (cursor.y + 8) % 9;
      if (p.has('down')) cursor.y = (cursor.y + 1) % 9;
      if (p.has('left') || p.has('right') || p.has('up') || p.has('down'))
        news = cellName(cursor.x, cursor.y);
      if (p.has('select') || p.has('fire')) {
        usedKeys = true;
        wanted = toMove(cursor.x, cursor.y);
      }
      if (state.turn === 'computer' && state.result === null) {
        waited += 1;
        if (waited < THINK_TICKS) return [];
        waited = 0;
        const before = state.boards.map((b) => b.cells.slice());
        const signals = step(state, {});
        state.boards.forEach((b, board) =>
          b.cells.forEach((mark, cell) => {
            if (mark === 'computer' && before[board]?.[cell] !== 'computer') {
              news = `The computer played the ${POSITIONS[board]} board, ${POSITIONS[cell]} cell. ${this.caption?.(false) ?? ''}`;
            }
          }),
        );
        return signals;
      }
      const move = wanted;
      wanted = undefined;
      return step(state, move ? { move } : {});
    },
    point(x, y) {
      for (let board = 0; board < 9; board += 1) {
        const bx = boardX(board);
        const by = boardY(board);
        if (x >= bx && x < bx + BOARD && y >= by && y < by + BOARD) {
          const cx = Math.floor((x - bx) / CELL);
          const cy = Math.floor((y - by) / CELL);
          cursor.x = (board % 3) * 3 + cx;
          cursor.y = Math.floor(board / 3) * 3 + cy;
          usedKeys = false;
          wanted = { board, cell: cy * 3 + cx };
          return;
        }
      }
    },
    draw(pen) {
      for (let board = 0; board < 9; board += 1) {
        const bx = boardX(board);
        const by = boardY(board);
        const b = state.boards[board];
        if (!b) continue;
        // The small grid.
        for (let i = 1; i < 3; i += 1) {
          pen.line(bx + i * CELL, by + 6, bx + i * CELL, by + BOARD - 6, 'dim');
          pen.line(bx + 6, by + i * CELL, bx + BOARD - 6, by + i * CELL, 'dim');
        }
        const won = b.result === 'human' || b.result === 'computer';
        b.cells.forEach((mark, cell) => {
          const x = bx + (cell % 3) * CELL + CELL / 2;
          const y = by + Math.floor(cell / 3) * CELL + CELL / 2;
          if (mark === 'human') {
            if (won) pen.line(x - 4, y, x + 4, y, 'dim');
            else cross(pen, x, y, CELL * 0.24);
          } else if (mark === 'computer') {
            if (won) pen.line(x - 4, y, x + 4, y, 'dim');
            else pen.circle(x, y, CELL * 0.27, 'fg');
          }
        });
        if (b.result === 'human')
          cross(pen, bx + BOARD / 2, by + BOARD / 2, BOARD * 0.32);
        else if (b.result === 'computer')
          pen.circle(bx + BOARD / 2, by + BOARD / 2, BOARD * 0.36, 'fg');
        else if (b.result === 'draw')
          pen.line(
            bx + 20,
            by + BOARD / 2,
            bx + BOARD - 20,
            by + BOARD / 2,
            'dim',
          );
        // Registration marks at the corners of every board you may play in.
        if (playable(state, board)) {
          const m = 10;
          for (const [cx, cy, sx, sy] of [
            [bx - 4, by - 4, 1, 1],
            [bx + BOARD + 4, by - 4, -1, 1],
            [bx - 4, by + BOARD + 4, 1, -1],
            [bx + BOARD + 4, by + BOARD + 4, -1, -1],
          ] as const) {
            pen.line(cx, cy, cx + m * sx, cy, 'accent');
            pen.line(cx, cy, cx, cy + m * sy, 'accent');
          }
        }
      }
      // The big grid between the boards.
      for (let i = 1; i < 3; i += 1) {
        const at = ORIGIN + i * BOARD + (i - 0.5) * GAP;
        pen.hair(at, ORIGIN - 6, at, VIEW - ORIGIN + 6);
        pen.hair(ORIGIN - 6, at, VIEW - ORIGIN + 6, at);
      }
      if (usedKeys && state.turn === 'human') {
        const board = Math.floor(cursor.y / 3) * 3 + Math.floor(cursor.x / 3);
        const x = boardX(board) + (cursor.x % 3) * CELL;
        const y = boardY(board) + (cursor.y % 3) * CELL;
        pen.rect(x + 4, y + 4, CELL - 8, CELL - 8, 'fg');
      }
    },
    boosters: () => [],
    news() {
      const out = news;
      news = undefined;
      return out;
    },
    caption() {
      if (state.result === 'human')
        return 'Round won. Play any cell to start the next one.';
      if (state.result === 'computer')
        return 'Round lost. Play any cell to start the next one.';
      if (state.result === 'draw')
        return 'A draw. Play any cell to replay the round.';
      if (state.turn === 'computer') return 'The computer is thinking.';
      if (state.forcedBoard === null) return 'Your move, on any open board.';
      return `Your move, on the ${POSITIONS[state.forcedBoard] ?? ''} board.`;
    },
  };
}

export const cartridge: Cartridge = {
  id: 'ttt',
  view: { width: VIEW, height: VIEW },
  pad: 'none',
  keys: [
    { keys: 'Arrow keys', does: 'Move the cursor' },
    { keys: 'Enter or Space', does: 'Place a cross' },
    { keys: 'Mouse', does: 'Click a cell' },
    { keys: 'P', does: 'Pause' },
  ],
  labels: { lives: 'Losses left', level: 'Round' },
  touch: 'Tap a cell to place a cross.',
  boosters: [],
  choice: {
    label: 'Difficulty',
    options: [
      { value: 'easy', label: 'Easy' },
      { value: 'medium', label: 'Medium' },
      { value: 'hard', label: 'Hard' },
    ],
    initial: 'medium',
  },
  start: (seed, choice) =>
    session(seed, choice === 'easy' || choice === 'hard' ? choice : 'medium'),
};
