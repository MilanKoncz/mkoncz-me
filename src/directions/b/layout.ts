/**
 * Direction B, Board: where every stone sits, per breakpoint.
 * Coordinates are board cells, 1-based: [column, row, width, height].
 * The first rect of a stone carries its content; further rects make it a polyomino:
 * tabs that reach into a neighbour, and strips that wrap around a neighbour's tab.
 * `plan()` validates every board at build time: rects stay on the board and never overlap.
 */

export type Rect = readonly [col: number, row: number, w: number, h: number];
export type Bp = 'm' | 't' | 'd';
export const BPS: readonly Bp[] = ['m', 't', 'd'];
export const COLS: Record<Bp, number> = { m: 8, t: 16, d: 24 };

export type StoneId = string;

export interface Board {
  rows: Record<Bp, number>;
  stones: Record<StoneId, Record<Bp, Rect[]>>;
}

interface Placed {
  rows: number;
  stones: Record<StoneId, Rect[]>;
}

interface StackItem {
  id: StoneId;
  w: number;
  /** Height in rows, including the strip row that wraps the previous tab. */
  h: number;
  align?: 'start' | 'end';
}

/**
 * Stack stones top to bottom so that they lock together.
 * Each stone except the last grows a 2 cell tab below it, on alternating sides.
 * The next stone starts on the tab's row and leaves a notch exactly where the tab sits.
 */
export function stack(items: StackItem[], cols: number): Placed {
  const stones: Record<StoneId, Rect[]> = {};
  let row = 1;
  let tab: Rect | null = null;

  const span = (item: StackItem): [number, number] => {
    const w = Math.min(item.w, cols);
    const col = item.align === 'end' ? cols - w + 1 : 1;
    return [col, w];
  };

  items.forEach((item, index) => {
    const [col, w] = span(item);
    const own: Rect[] = [];

    const overlapStart = tab ? Math.max(col, tab[0]) : 0;
    const overlapEnd = tab ? Math.min(col + w, tab[0] + tab[2]) : 0;

    if (tab && overlapEnd > overlapStart) {
      own.push([col, row + 1, w, item.h - 1]);
      if (overlapStart > col) own.push([col, row, overlapStart - col, 1]);
      if (col + w > overlapEnd)
        own.push([overlapEnd, row, col + w - overlapEnd, 1]);
    } else {
      own.push([col, row, w, item.h]);
    }

    // The tab only grows where the next stone can take it: inside the columns both stones share.
    const next = items[index + 1];
    tab = null;
    if (next) {
      const [nextCol, nextW] = span(next);
      const lo = Math.max(col, nextCol);
      const hi = Math.min(col + w, nextCol + nextW) - 2;
      if (hi >= lo) {
        const tabCol = index % 2 === 0 ? lo : hi;
        tab = [tabCol, row + item.h, 2, 1];
        own.push(tab);
      }
    }

    stones[item.id] = own;
    row += item.h;
  });

  return { rows: row - 1, stones };
}

/**
 * Corner chain, the Blokus rule: stones of one colour touch only at their corners.
 * Stones alternate between the left and right part of the board and step down.
 */
export function chain(
  ids: StoneId[],
  cols: number,
  w: number,
  h: number,
): Placed {
  const stones: Record<StoneId, Rect[]> = {};
  ids.forEach((id, index) => {
    const col = cols === 24 ? 1 + index * w : index % 2 === 0 ? 1 : 1 + w;
    stones[id] = [[col, 1 + index * h, w, h]];
  });
  return { rows: ids.length * h, stones };
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a[0] < b[0] + b[2] &&
    b[0] < a[0] + a[2] &&
    a[1] < b[1] + b[3] &&
    b[1] < a[1] + a[3]
  );
}

/** Assemble and validate one board. Throws at build time if a stone leaves the board or overlaps another. */
export function plan(name: string, d: Placed, t: Placed, m: Placed): Board {
  const ids = Object.keys(d.stones);
  const stones: Board['stones'] = {};
  for (const id of ids) {
    const sd = d.stones[id];
    const st = t.stones[id];
    const sm = m.stones[id];
    if (!sd || !st || !sm)
      throw new Error(`Board ${name}: stone ${id} is missing a breakpoint`);
    stones[id] = { m: sm, t: st, d: sd };
  }
  const board: Board = { rows: { m: m.rows, t: t.rows, d: d.rows }, stones };

  for (const bp of BPS) {
    const all: { id: string; rect: Rect }[] = [];
    for (const id of ids) {
      for (const rect of board.stones[id]?.[bp] ?? []) {
        const [c, r, w, h] = rect;
        if (
          c < 1 ||
          r < 1 ||
          w < 1 ||
          h < 1 ||
          c + w - 1 > COLS[bp] ||
          r + h - 1 > board.rows[bp]
        ) {
          throw new Error(
            `Board ${name} (${bp}): stone ${id} leaves the board at ${rect.join(',')}`,
          );
        }
        for (const other of all) {
          if (overlaps(other.rect, rect))
            throw new Error(
              `Board ${name} (${bp}): ${id} overlaps ${other.id}`,
            );
        }
        all.push({ id, rect });
      }
    }
  }
  return board;
}

/** Bounding box of a stone's rects. */
export function bbox(rects: Rect[]): Rect {
  const c = Math.min(...rects.map((r) => r[0]));
  const r = Math.min(...rects.map((x) => x[1]));
  const c2 = Math.max(...rects.map((x) => x[0] + x[2]));
  const r2 = Math.max(...rects.map((x) => x[1] + x[3]));
  return [c, r, c2 - c, r2 - r];
}

/** CSS grid-area for a rect, optionally relative to an origin box. */
export function area(rect: Rect, origin?: Rect): string {
  const c = origin ? rect[0] - origin[0] + 1 : rect[0];
  const r = origin ? rect[1] - origin[1] + 1 : rect[1];
  return `${r} / ${c} / span ${rect[3]} / span ${rect[2]}`;
}

/* The boards. */

export const hero = plan(
  'hero',
  {
    rows: 11,
    stones: {
      name: [
        [2, 2, 14, 4],
        [2, 6, 2, 1],
      ],
      intro: [
        [2, 7, 11, 3],
        [4, 6, 9, 1],
      ],
      portrait: [
        [19, 2, 4, 5],
        [19, 7, 2, 1],
      ],
      now: [
        [14, 8, 8, 3],
        [14, 7, 5, 1],
      ],
    },
  },
  {
    rows: 11,
    stones: {
      name: [
        [1, 1, 11, 3],
        [1, 4, 2, 1],
      ],
      intro: [
        [1, 5, 11, 3],
        [3, 4, 9, 1],
      ],
      portrait: [
        [12, 1, 5, 6],
        [15, 7, 2, 1],
      ],
      now: [
        [6, 9, 11, 3],
        [12, 8, 5, 1],
        [12, 7, 3, 1],
      ],
    },
  },
  {
    rows: 13,
    stones: {
      name: [
        [1, 1, 8, 3],
        [1, 4, 2, 1],
      ],
      intro: [
        [1, 5, 8, 4],
        [3, 4, 6, 1],
      ],
      portrait: [[1, 9, 4, 5]],
      now: [[5, 9, 4, 5]],
    },
  },
);

export const about = plan(
  'about',
  {
    rows: 10,
    stones: {
      text: [[2, 2, 12, 4]],
      from: [
        [16, 2, 7, 2],
        [16, 4, 2, 1],
      ],
      languages: [
        [16, 5, 8, 3],
        [18, 4, 4, 1],
        [22, 8, 2, 1],
      ],
      next: [
        [16, 9, 8, 2],
        [16, 8, 6, 1],
      ],
    },
  },
  stack(
    [
      { id: 'text', w: 14, h: 4 },
      { id: 'from', w: 9, h: 3, align: 'end' },
      { id: 'languages', w: 12, h: 5 },
      { id: 'next', w: 9, h: 3, align: 'end' },
    ],
    COLS.t,
  ),
  stack(
    [
      { id: 'text', w: 8, h: 5 },
      { id: 'from', w: 8, h: 4 },
      { id: 'languages', w: 8, h: 5 },
      { id: 'next', w: 8, h: 3 },
    ],
    COLS.m,
  ),
);

export const work = plan(
  'work',
  {
    rows: 25,
    stones: {
      apex: [
        [2, 2, 22, 7],
        [21, 9, 3, 1],
      ],
      enactus: [
        [2, 10, 20, 8],
        [2, 9, 19, 1],
        [2, 18, 3, 1],
      ],
      blokus: [
        [2, 19, 21, 7],
        [5, 18, 18, 1],
      ],
    },
  },
  {
    rows: 25,
    stones: {
      apex: [
        [1, 1, 16, 7],
        [14, 8, 3, 1],
      ],
      enactus: [
        [1, 9, 16, 8],
        [1, 8, 13, 1],
        [1, 17, 3, 1],
      ],
      blokus: [
        [1, 18, 16, 8],
        [4, 17, 13, 1],
      ],
    },
  },
  stack(
    [
      { id: 'apex', w: 8, h: 12 },
      { id: 'enactus', w: 8, h: 14 },
      { id: 'blokus', w: 8, h: 15 },
    ],
    COLS.m,
  ),
);

/** In time order: the degree began first, the exchange year is the latest move. */
export const pathOrder = [
  'degree',
  'assistant',
  'certificate',
  'exchange',
] as const;

export const path = plan(
  'path',
  chain([...pathOrder], COLS.d, 6, 3),
  chain([...pathOrder], COLS.t, 8, 3),
  chain([...pathOrder], COLS.m, 4, 5),
);

export const honours = plan(
  'honours',
  {
    rows: 8,
    stones: {
      studienstiftung: [[2, 2, 12, 5]],
      efellows: [
        [15, 2, 9, 2],
        [15, 4, 2, 1],
      ],
      globalku: [
        [15, 5, 9, 3],
        [17, 4, 7, 1],
      ],
    },
  },
  stack(
    [
      { id: 'studienstiftung', w: 16, h: 4 },
      { id: 'efellows', w: 10, h: 3, align: 'end' },
      { id: 'globalku', w: 12, h: 3 },
    ],
    COLS.t,
  ),
  stack(
    [
      { id: 'studienstiftung', w: 8, h: 4 },
      { id: 'efellows', w: 8, h: 3 },
      { id: 'globalku', w: 8, h: 4 },
    ],
    COLS.m,
  ),
);

export const contact = plan(
  'contact',
  {
    rows: 9,
    stones: {
      write: [[2, 2, 16, 6]],
      cv: [
        [19, 2, 5, 3],
        [18, 5, 6, 1],
      ],
    },
  },
  stack(
    [
      { id: 'write', w: 16, h: 6 },
      { id: 'cv', w: 7, h: 3, align: 'end' },
    ],
    COLS.t,
  ),
  stack(
    [
      { id: 'write', w: 8, h: 7 },
      { id: 'cv', w: 8, h: 3 },
    ],
    COLS.m,
  ),
);
