import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { ttt } from '../index.ts';
import { assertReplay, assertStart } from '../shared/test-support.ts';

const human = 'human';
const computer = 'computer';

function won(mark: ttt.Mark): ttt.Board {
  return {
    cells: [mark, mark, mark, null, null, null, null, null, null],
    result: mark,
  };
}

const draw = (): ttt.Board => ({
  cells: [
    human,
    computer,
    human,
    human,
    computer,
    computer,
    computer,
    human,
    human,
  ],
  result: 'draw',
});

test('ttt: starts with nine empty boards and 81 legal moves', () => {
  const state = ttt.createGame();
  assertStart(state, 9, 9, 3);
  strictEqual(state.difficulty, 'medium');
  strictEqual(state.turn, human);
  strictEqual(ttt.legalMoves(state).length, 81);
});

test('ttt: playable boards are the forced one, all open ones when free, none after the round', () => {
  const state = ttt.createGame();
  deepStrictEqual(ttt.playableBoards(state), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  state.forcedBoard = 6;
  deepStrictEqual(ttt.playableBoards(state), [6]);

  // Sent to a board that is won or full: play anywhere that is still open.
  for (const closed of [draw(), won(human)]) {
    const free = ttt.createGame();
    free.boards[4] = closed;
    free.boards[7] = won(computer);
    ttt.step(free, { move: { board: 0, cell: 4 } });
    strictEqual(free.forcedBoard, null);
    deepStrictEqual(ttt.playableBoards(free), [0, 1, 2, 3, 5, 6, 8]);
  }

  const over = ttt.createGame();
  over.result = human;
  deepStrictEqual(ttt.playableBoards(over), []);
  strictEqual(ttt.legalMoves(over).length, 0);
});

test('ttt: a move redirects the next player and a closed board grants free choice', () => {
  const state = ttt.createGame({ difficulty: 'easy' }, 13);
  ttt.step(state, { move: { board: 0, cell: 4 } });
  strictEqual(state.forcedBoard, 4);
  strictEqual(state.turn, computer);
  ok(ttt.legalMoves(state).every((move) => move.board === 4));
  ttt.step(state, { move: { board: 1, cell: 0 } });
  strictEqual(state.boards[1]!.cells[0], null);
  strictEqual(
    state.boards[4]!.cells.filter((cell) => cell === computer).length,
    1,
  );

  for (const closed of [draw(), won(human)]) {
    const free = ttt.createGame();
    free.boards[4] = closed;
    ttt.step(free, { move: { board: 0, cell: 4 } });
    strictEqual(free.forcedBoard, null);
    strictEqual(ttt.legalMoves(free).length, 71);
    ok(ttt.legalMoves(free).every((move) => move.board !== 4));
  }
});

test('ttt: winning a board and the round scores points and advances the level', () => {
  const state = ttt.createGame();
  state.boards[0] = won(human);
  state.boards[1] = won(human);
  state.boards[2]!.cells = [
    human,
    human,
    null,
    computer,
    null,
    null,
    null,
    null,
    null,
  ];
  state.forcedBoard = 2;
  deepStrictEqual(ttt.step(state, { move: { board: 0, cell: 8 } }), []);
  const events = ttt.step(state, { move: { board: 2, cell: 2 } });
  deepStrictEqual(
    events.filter((event) => event.type === 'scoreChanged'),
    [
      { type: 'scoreChanged', score: 10, delta: 10 },
      { type: 'scoreChanged', score: 110, delta: 100 },
    ],
  );
  ok(events.some((event) => event.type === 'levelUp' && event.level === 2));
  strictEqual(state.result, human);
  ttt.step(state, {});
  strictEqual(state.result, human);
  ttt.step(state, { move: { board: 2, cell: 2 } });
  strictEqual(state.result, null);
  strictEqual(state.level, 2);
  strictEqual(state.boards[0]!.result, null);
});

test('ttt: a computer round win costs a life and the final loss ends the match', () => {
  const state = ttt.createGame({ difficulty: 'hard' });
  state.boards[0] = won(computer);
  state.boards[1] = won(computer);
  state.boards[2]!.cells = [
    computer,
    computer,
    null,
    human,
    null,
    null,
    null,
    null,
    null,
  ];
  state.turn = computer;
  state.forcedBoard = 2;
  const final = structuredClone(state);
  ok(
    ttt
      .step(state, {})
      .some((event) => event.type === 'lifeLost' && event.lives === 2),
  );
  final.lives = 1;
  const events = ttt.step(final, {});
  ok(events.some((event) => event.type === 'gameOver'));
  strictEqual(final.gameOver, true);
  deepStrictEqual(ttt.step(final, { move: { board: 0, cell: 0 } }), []);
});

test('ttt: hard preserves a forced win against every legal reply', () => {
  const state = ttt.createGame({ difficulty: 'hard' });
  state.turn = computer;
  state.forcedBoard = 8;
  state.boards = [
    won(computer),
    won(computer),
    {
      cells: [
        null,
        computer,
        computer,
        null,
        computer,
        computer,
        null,
        null,
        human,
      ],
      result: null,
    },
    won(human),
    won(human),
    {
      cells: [
        human,
        human,
        null,
        computer,
        computer,
        human,
        null,
        null,
        computer,
      ],
      result: null,
    },
    draw(),
    draw(),
    {
      cells: [
        computer,
        computer,
        null,
        human,
        human,
        null,
        human,
        computer,
        human,
      ],
      result: null,
    },
  ];
  deepStrictEqual(ttt.legalMoves(state), [
    { board: 8, cell: 2 },
    { board: 8, cell: 5 },
  ]);
  ttt.step(state, {});
  strictEqual(state.boards[8]!.cells[2], computer);
  const replies = ttt.legalMoves(state);
  ok(replies.length > 1);
  for (const move of replies) {
    const branch = structuredClone(state);
    ttt.step(branch, { move });
    ttt.step(branch, {});
    strictEqual(branch.result, computer);
  }
});

test('ttt: all difficulties replay identically over 600 ticks', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    assertReplay(
      () => ttt.createGame({ difficulty }, 90),
      ttt.step,
      (tick, state) => {
        if (
          tick % 17 !== 0 ||
          (state.result === null && state.turn === computer)
        )
          return {};
        const moves = ttt.legalMoves(state);
        return { move: moves[tick % moves.length] ?? { board: 0, cell: 0 } };
      },
    );
  }
});
