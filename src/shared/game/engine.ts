import { INKS } from './types.ts';
import type {
  BoardState,
  Cell,
  Ink,
  Move,
  Orientation,
  Puzzle,
  Rot,
  Spot,
  Stencil,
} from './types.ts';

/** Ink counts per cell are capped so a cell always encodes into one small integer. */
export const MAX_LAYERS = 3;

const INK_BASE: Record<Ink, number> = { teal: 1, pink: 4, yellow: 16 };

export const normalize = (cells: readonly Cell[]): Cell[] => {
  if (cells.length === 0) return [];
  let minR = Infinity;
  let minC = Infinity;
  for (const [r, c] of cells) {
    minR = Math.min(minR, r);
    minC = Math.min(minC, c);
  }
  return cells
    .map(([r, c]): Cell => [r - minR, c - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

export const bounds = (cells: readonly Cell[]) => {
  let h = 0;
  let w = 0;
  for (const [r, c] of cells) {
    h = Math.max(h, r + 1);
    w = Math.max(w, c + 1);
  }
  return { h, w };
};

const mirror = (cells: readonly Cell[]): Cell[] => {
  const { w } = bounds(cells);
  return normalize(cells.map(([r, c]): Cell => [r, w - 1 - c]));
};

const rotateCw = (cells: readonly Cell[]): Cell[] => {
  const { h } = bounds(cells);
  return normalize(cells.map(([r, c]): Cell => [c, h - 1 - r]));
};

/** Cells of a stencil after flipping (first) then rotating clockwise `rot` times. */
export const orient = (cells: readonly Cell[], o: Orientation): Cell[] => {
  let out = o.flip ? mirror(cells) : normalize(cells);
  for (let i = 0; i < o.rot; i++) out = rotateCw(out);
  return out;
};

export const shapeKey = (cells: readonly Cell[]): string =>
  normalize(cells)
    .map(([r, c]) => `${r},${c}`)
    .join(';');

/** Tapping rotate turns the visible shape a quarter clockwise. */
export const tapRotate = (o: Orientation): Orientation => ({
  rot: ((o.rot + 1) % 4) as Rot,
  flip: o.flip,
});

/**
 * Tapping flip mirrors the visible shape left to right.
 * Mirror after R^r F^f equals R^-r F^(1-f), so the rotation inverts.
 */
export const tapFlip = (o: Orientation): Orientation => ({
  rot: ((4 - o.rot) % 4) as Rot,
  flip: !o.flip,
});

const ALL_ORIENTATIONS: Orientation[] = [false, true].flatMap((flip) =>
  ([0, 1, 2, 3] as const).map((rot) => ({ rot, flip }))
);

const orientationId = (o: Orientation) => o.rot + (o.flip ? 4 : 0);

/** Fewest rotate/flip taps from the tray orientation to any orientation with the given shape. */
export const minTaps = (cells: readonly Cell[], goalKey: string): number => {
  const start: Orientation = { rot: 0, flip: false };
  const seen = new Set<number>([orientationId(start)]);
  let frontier: Orientation[] = [start];
  for (let depth = 0; frontier.length > 0; depth++) {
    const nextFrontier: Orientation[] = [];
    for (const o of frontier) {
      if (shapeKey(orient(cells, o)) === goalKey) return depth;
      for (const n of [tapRotate(o), tapFlip(o)]) {
        const id = orientationId(n);
        if (seen.has(id)) continue;
        seen.add(id);
        nextFrontier.push(n);
      }
    }
    frontier = nextFrontier;
  }
  throw new Error('goal shape is not an orientation of this stencil');
};

export const distinctOrientations = (cells: readonly Cell[]): number =>
  new Set(ALL_ORIENTATIONS.map((o) => shapeKey(orient(cells, o)))).size;

/** Same key for every rotation and mirror of a shape. */
export const canonicalKey = (cells: readonly Cell[]): string =>
  ALL_ORIENTATIONS.map((o) => shapeKey(orient(cells, o))).sort()[0] ?? '';

export const fits = (size: number, cells: readonly Cell[], row: number, col: number): boolean => {
  const { h, w } = bounds(cells);
  return row >= 0 && col >= 0 && row + h <= size && col + w <= size;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Slide a spot back inside the board edges for the given oriented cells. */
export const clampSpot = (size: number, oriented: readonly Cell[], spot: Spot): Spot => {
  const { h, w } = bounds(oriented);
  return { row: clamp(spot.row, 0, size - h), col: clamp(spot.col, 0, size - w) };
};

export const encodeCounts = (counts: Record<Ink, number>): number =>
  INKS.reduce((acc, ink) => acc + Math.min(counts[ink], MAX_LAYERS) * INK_BASE[ink], 0);

export const decodeCell = (value: number): Record<Ink, number> => ({
  teal: value % 4,
  pink: Math.floor(value / 4) % 4,
  yellow: Math.floor(value / 16) % 4,
});

/** Ink layers stacked on every cell, encoded row-major. Placed stencils must already fit. */
export const composite = (size: number, stencils: readonly Stencil[], state: BoardState): number[] => {
  const out = new Array<number>(size * size).fill(0);
  stencils.forEach((stencil, i) => {
    const piece = state[i];
    if (!piece?.at) return;
    const { row, col } = piece.at;
    const add = INK_BASE[stencil.ink];
    for (const [r, c] of orient(stencil.cells, piece.o)) {
      const idx = (row + r) * size + (col + c);
      const current = out[idx] ?? 0;
      const layers = Math.floor(current / add) % 4;
      if (layers < MAX_LAYERS) out[idx] = current + add;
    }
  });
  return out;
};

export const emptyState = (puzzle: Puzzle): BoardState =>
  puzzle.stencils.map(() => ({ o: { rot: 0, flip: false }, at: null }));

export const isSolved = (puzzle: Puzzle, state: BoardState): boolean => {
  if (state.length !== puzzle.stencils.length || state.some((p) => p.at === null)) return false;
  const printed = composite(puzzle.size, puzzle.stencils, state);
  return printed.every((v, i) => v === puzzle.target[i]);
};

/** Cells that already match the target, for progress feedback. */
export const matchCount = (puzzle: Puzzle, state: BoardState): number => {
  const printed = composite(puzzle.size, puzzle.stencils, state);
  return printed.reduce((n, v, i) => (v === puzzle.target[i] ? n + 1 : n), 0);
};

/**
 * Apply one player move. Returns null for an illegal or no-op move so replays can reject logs.
 * Stencils can be turned in the tray. A placed stencil turns around its middle, then slides
 * back inside the board if the turn pushed it over an edge.
 */
export const applyMove = (puzzle: Puzzle, state: BoardState, move: Move): BoardState | null => {
  const stencil = puzzle.stencils[move.i];
  const current = state[move.i];
  if (!stencil || !current) return null;
  const next = [...state];

  switch (move.t) {
    case 'place': {
      if (!Number.isInteger(move.row) || !Number.isInteger(move.col)) return null;
      if (!fits(puzzle.size, orient(stencil.cells, current.o), move.row, move.col)) return null;
      if (current.at && current.at.row === move.row && current.at.col === move.col) return null;
      next[move.i] = { o: current.o, at: { row: move.row, col: move.col } };
      return next;
    }
    case 'lift': {
      if (!current.at) return null;
      next[move.i] = { o: current.o, at: null };
      return next;
    }
    case 'rot':
    case 'flip': {
      const o = move.t === 'rot' ? tapRotate(current.o) : tapFlip(current.o);
      if (!current.at) {
        next[move.i] = { o, at: null };
        return next;
      }
      const before = bounds(orient(stencil.cells, current.o));
      const turnedCells = orient(stencil.cells, o);
      const after = bounds(turnedCells);
      const at = clampSpot(puzzle.size, turnedCells, {
        row: current.at.row + Math.floor((before.h - after.h) / 2),
        col: current.at.col + Math.floor((before.w - after.w) / 2),
      });
      next[move.i] = { o, at };
      return next;
    }
  }
};

export type ReplayResult =
  | { ok: true; state: BoardState; moves: number; solved: boolean }
  | { ok: false; error: string };

export const MAX_MOVES = 500;

/** Replay a move log from an empty board. The server uses this so scores cannot be faked. */
export const replay = (puzzle: Puzzle, moves: readonly Move[]): ReplayResult => {
  if (moves.length > MAX_MOVES) return { ok: false, error: 'too many moves' };
  let state = emptyState(puzzle);
  for (let n = 0; n < moves.length; n++) {
    const move = moves[n];
    if (!move) return { ok: false, error: `missing move ${n}` };
    const next = applyMove(puzzle, state, move);
    if (!next) return { ok: false, error: `illegal move ${n}` };
    state = next;
  }
  return { ok: true, state, moves: moves.length, solved: isSolved(puzzle, state) };
};
