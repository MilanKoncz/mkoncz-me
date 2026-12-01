/**
 * The six tracks of the depot. Names are always shown misspelt: they flicker between variants,
 * and none of them is ever the original title. names.test.ts guards that.
 */
export type GameId =
  'ttt' | 'snake' | 'invaders' | 'maze' | 'rocks' | 'breakout';

export interface Track {
  id: GameId;
  /** Misspelt names to flicker between. The first is the fixed one for reduced motion. */
  names: readonly string[];
  /** What it is, in plain words. Screen readers get this instead of the flickering name. */
  kind: string;
  /** One line on how it plays here. */
  note: string;
}

export const tracks: readonly Track[] = [
  {
    id: 'ttt',
    names: ['T1c T4c T0e', 'T!c T@c T0e', 'Tic T4c T%e', 'T1c-T@c-To3'],
    kind: 'Boards in boards',
    note: 'Nine boards in one, against the computer on three levels.',
  },
  {
    id: 'snake',
    names: ['Sn4ke', '$nake', 'Sn@k3', '5nake'],
    kind: 'Grid crawler',
    note: 'Grow along the grid. Faster with every metre.',
  },
  {
    id: 'invaders',
    names: [
      'Sp@ce Inv4ders',
      'Spac3 Inv@ders',
      '$pace 1nvaders',
      'Sp4c3 Inv%ders',
    ],
    kind: 'Space shooter',
    note: 'Waves march down. Hold the line behind the cover.',
  },
  {
    id: 'maze',
    names: ['P#c M%6', '$ac Man', 'P4c M@n', 'P@c M#n'],
    kind: 'Maze chase',
    note: 'Clear the dots. Four chasers, each with its own mind.',
  },
  {
    id: 'rocks',
    names: ['Ast3r0ids', '@steroids', 'Ast#r01ds', '4st3roid$'],
    kind: 'Rocks in space',
    note: 'Turn, thrust, fire. Large rocks split. Clear the fragments.',
  },
  {
    id: 'breakout',
    names: ['Br3ak0ut', 'Bre@k0ut', '8reakout', 'Br#akou7'],
    kind: 'Brick breaker',
    note: 'Bounce the ball through the wall, row by row.',
  },
];

/** The originals the names must never spell. Kept only for the test. */
export const ORIGINALS: Readonly<Record<GameId, readonly string[]>> = {
  ttt: ['tictactoe', 'ultimatetictactoe'],
  snake: ['snake'],
  invaders: ['spaceinvaders', 'invaders'],
  maze: ['pacman'],
  rocks: ['asteroids'],
  breakout: ['breakout'],
};

/** Where a track lives in the address bar: by number, so no game id shows there. */
export const trackHash = (id: GameId): string =>
  `track-${tracks.findIndex((t) => t.id === id) + 1}`;

/** Letters only, lower case: "P4c-M@n" becomes "p4cmn". Leetspeak is not undone on purpose. */
export const letters = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, '');
