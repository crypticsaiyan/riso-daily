import { decodeCell, orient, shapeKey, tapFlip, tapRotate } from './engine.ts';
import { INKS } from './types.ts';
import type { BoardState, Cell, Ink, Move, Orientation, Puzzle } from './types.ts';

type Candidate = {
  o: Orientation;
  row: number;
  col: number;
  idx: number[];
};

const ORIENTATIONS: Orientation[] = [false, true].flatMap((flip) =>
  ([0, 1, 2, 3] as const).map((rot) => ({ rot, flip }))
);

const candidatesFor = (size: number, cells: readonly Cell[]): Candidate[] => {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const o of ORIENTATIONS) {
    const shape = orient(cells, o);
    const key = shapeKey(shape);
    if (seen.has(key)) continue;
    seen.add(key);
    let h = 0;
    let w = 0;
    for (const [r, c] of shape) {
      h = Math.max(h, r + 1);
      w = Math.max(w, c + 1);
    }
    for (let row = 0; row + h <= size; row++) {
      for (let col = 0; col + w <= size; col++) {
        out.push({ o, row, col, idx: shape.map(([r, c]) => (row + r) * size + (col + c)) });
      }
    }
  }
  return out;
};

/**
 * Find a layout that prints the target, or null if none exists.
 * Backtracks stencil by stencil and prunes any spot that would over-ink a cell.
 */
export const solve = (puzzle: Puzzle): BoardState | null => {
  const { size } = puzzle;
  const need: Record<Ink, number[]> = { teal: [], pink: [], yellow: [] };
  puzzle.target.forEach((v) => {
    const counts = decodeCell(v);
    for (const ink of INKS) need[ink].push(counts[ink]);
  });

  const have: Record<Ink, number[]> = {
    teal: new Array<number>(size * size).fill(0),
    pink: new Array<number>(size * size).fill(0),
    yellow: new Array<number>(size * size).fill(0),
  };

  const options = puzzle.stencils.map((s, i) => ({
    i,
    ink: s.ink,
    cands: candidatesFor(size, s.cells).filter((c) => c.idx.every((k) => (need[s.ink][k] ?? 0) > 0)),
  }));
  options.sort((a, b) => a.cands.length - b.cands.length);

  const chosen = new Array<Candidate | null>(puzzle.stencils.length).fill(null);

  const done = () =>
    INKS.every((ink) => need[ink].every((n, k) => n === have[ink][k]));

  const search = (depth: number): boolean => {
    const opt = options[depth];
    if (!opt) return done();
    const h = have[opt.ink];
    const n = need[opt.ink];
    for (const cand of opt.cands) {
      if (cand.idx.some((k) => (h[k] ?? 0) + 1 > (n[k] ?? 0))) continue;
      for (const k of cand.idx) h[k] = (h[k] ?? 0) + 1;
      chosen[opt.i] = cand;
      if (search(depth + 1)) return true;
      for (const k of cand.idx) h[k] = (h[k] ?? 0) - 1;
      chosen[opt.i] = null;
    }
    return false;
  };

  if (!search(0)) return null;
  return chosen.map((c) => (c ? { o: c.o, at: { row: c.row, col: c.col } } : { o: { rot: 0, flip: false }, at: null }));
};

/** Shortest rotate/flip tap sequence from the tray orientation to `goal`. */
export const tapPath = (goal: Orientation): ('rot' | 'flip')[] => {
  const id = (o: Orientation) => o.rot + (o.flip ? 4 : 0);
  const prev = new Map<number, { from: number; tap: 'rot' | 'flip' } | null>([[0, null]]);
  const queue: Orientation[] = [{ rot: 0, flip: false }];
  while (queue.length > 0) {
    const o = queue.shift();
    if (!o) break;
    if (id(o) === id(goal)) break;
    for (const [tap, n] of [
      ['rot', tapRotate(o)],
      ['flip', tapFlip(o)],
    ] as const) {
      if (prev.has(id(n))) continue;
      prev.set(id(n), { from: id(o), tap });
      queue.push(n);
    }
  }
  const taps: ('rot' | 'flip')[] = [];
  let cur = id(goal);
  for (let step = prev.get(cur); step; step = prev.get(cur)) {
    taps.unshift(step.tap);
    cur = step.from;
  }
  return taps;
};

/** A move log that turns each stencil in the tray, then drops it in place. */
export const movesFor = (state: BoardState): Move[] =>
  state.flatMap((piece, i): Move[] => {
    if (!piece.at) return [];
    return [
      ...tapPath(piece.o).map((t): Move => ({ t, i })),
      { t: 'place', i, row: piece.at.row, col: piece.at.col },
    ];
  });
