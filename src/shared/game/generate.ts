import {
  bounds,
  canonicalKey,
  composite,
  distinctOrientations,
  fits,
  minTaps,
  normalize,
  orient,
  shapeKey,
} from './engine.ts';
import { colorGap, MIN_COLOR_GAP } from './color.ts';
import { createRng } from './rng.ts';
import type { Rng } from './rng.ts';
import { INKS } from './types.ts';
import type { Cell, Ink, Orientation, Puzzle, Stencil } from './types.ts';

/** A stencil as its author laid it on the board. */
export type LaidStencil = {
  ink: Ink;
  cells: Cell[];
  row: number;
  col: number;
};

export type Difficulty = {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  size: number;
  stencils: number;
  minCells: number;
  maxCells: number;
};

export const DIFFICULTIES: readonly Difficulty[] = [
  { level: 1, label: 'Gentle', size: 5, stencils: 3, minCells: 4, maxCells: 5 },
  { level: 2, label: 'Easy', size: 5, stencils: 3, minCells: 5, maxCells: 6 },
  { level: 3, label: 'Medium', size: 6, stencils: 4, minCells: 5, maxCells: 6 },
  { level: 4, label: 'Tricky', size: 6, stencils: 4, minCells: 5, maxCells: 7 },
  { level: 5, label: 'Hard', size: 6, stencils: 5, minCells: 5, maxCells: 7 },
  { level: 6, label: 'Sunday special', size: 7, stencils: 6, minCells: 5, maxCells: 8 },
];

/** Monday starts gentle and the week ramps up to a big Sunday, like a newspaper puzzle. */
const LEVEL_BY_WEEKDAY = [6, 1, 2, 3, 3, 4, 5] as const;

export const difficultyForDate = (dateKey: string): Difficulty => {
  const weekday = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  const level = LEVEL_BY_WEEKDAY[weekday] ?? 3;
  const found = DIFFICULTIES[level - 1];
  if (!found) throw new Error(`no difficulty for level ${level}`);
  return found;
};

export type Issue =
  | 'too-few-stencils'
  | 'too-many-stencils'
  | 'stencil-too-small'
  | 'off-board'
  | 'no-overlap'
  | 'isolated-stencil'
  | 'duplicate-shapes';

export const MIN_STENCILS = 2;
export const MAX_STENCILS = 6;

/** Checks that make a layout worth playing. Shared by the daily generator and the Print Shop. */
export const checkLayout = (size: number, laid: readonly LaidStencil[]): Issue[] => {
  const issues = new Set<Issue>();
  if (laid.length < MIN_STENCILS) issues.add('too-few-stencils');
  if (laid.length > MAX_STENCILS) issues.add('too-many-stencils');

  const footprints = laid.map((s) => {
    const cells = normalize(s.cells);
    if (cells.length < 3) issues.add('stencil-too-small');
    if (!fits(size, cells, s.row, s.col)) issues.add('off-board');
    return new Set(cells.map(([r, c]) => (s.row + r) * size + (s.col + c)));
  });

  let overlapCells = 0;
  const counts = new Map<number, number>();
  for (const fp of footprints) for (const idx of fp) counts.set(idx, (counts.get(idx) ?? 0) + 1);
  for (const n of counts.values()) if (n > 1) overlapCells++;
  if (laid.length >= MIN_STENCILS && overlapCells < laid.length - 1) issues.add('no-overlap');

  footprints.forEach((fp, i) => {
    const touches = footprints.some((other, j) => j !== i && [...fp].some((idx) => other.has(idx)));
    if (!touches && laid.length > 1) issues.add('isolated-stencil');
  });

  const canon = laid.map((s) => canonicalKey(s.cells));
  if (new Set(canon).size !== canon.length) issues.add('duplicate-shapes');

  return [...issues];
};

const randomOrientation = (rng: Rng): Orientation => ({
  rot: rng.pick([0, 1, 2, 3] as const),
  flip: rng.next() < 0.5,
});

/**
 * Turn a finished layout into a puzzle: the layout prints the target, and each stencil goes
 * into the tray in a scrambled orientation so the player has to work out how it turns.
 */
export const buildPuzzle = (size: number, laid: readonly LaidStencil[], rng: Rng): Puzzle => {
  const solution = laid.map((s) => ({ ...s, cells: normalize(s.cells) }));
  const solutionStencils: Stencil[] = solution.map((s) => ({ ink: s.ink, cells: s.cells }));
  const target = composite(
    size,
    solutionStencils,
    solution.map((s) => ({ o: { rot: 0, flip: false }, at: { row: s.row, col: s.col } }))
  );

  let par = 0;
  const stencils = solution.map((s): Stencil => {
    const goal = shapeKey(s.cells);
    let tray = s.cells;
    for (let attempt = 0; attempt < 8; attempt++) {
      tray = orient(s.cells, randomOrientation(rng));
      if (shapeKey(tray) !== goal || distinctOrientations(s.cells) === 1) break;
    }
    par += 1 + minTaps(tray, goal);
    return { ink: s.ink, cells: tray };
  });

  return { size, stencils, target, par };
};

const DIRS: readonly Cell[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const randomShape = (rng: Rng, cellCount: number, maxSpan: number): Cell[] => {
  const cells = new Map<string, Cell>([['0,0', [0, 0]]]);
  let guard = 0;
  while (cells.size < cellCount && guard++ < 500) {
    const [r, c] = rng.pick([...cells.values()]);
    const [dr, dc] = rng.pick(DIRS);
    const cand: Cell = [r + dr, c + dc];
    const key = `${cand[0]},${cand[1]}`;
    if (cells.has(key)) continue;
    const trial = normalize([...cells.values(), cand]);
    const { h, w } = bounds(trial);
    if (h > maxSpan || w > maxSpan) continue;
    cells.set(key, cand);
  }
  return normalize([...cells.values()]);
};

const pickInks = (rng: Rng, count: number): Ink[] => {
  const inks: Ink[] = rng.shuffle(INKS);
  while (inks.length < count) inks.push(rng.pick(INKS));
  return rng.shuffle(inks.slice(0, count));
};

const ATTEMPTS = 4000;

const tryGenerate = (seed: string, difficulty: Difficulty): Puzzle | null => {
  const rng = createRng(seed);
  const maxSpan = difficulty.size - 2;

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const inks = pickInks(rng, difficulty.stencils);
    const laid = inks.map((ink): LaidStencil => {
      const cells = randomShape(rng, rng.int(difficulty.minCells, difficulty.maxCells), maxSpan);
      const { h, w } = bounds(cells);
      return { ink, cells, row: rng.int(0, difficulty.size - h), col: rng.int(0, difficulty.size - w) };
    });

    if (checkLayout(difficulty.size, laid).length > 0) continue;
    if (laid.some((s) => distinctOrientations(s.cells) < 4)) continue;

    const puzzle = buildPuzzle(difficulty.size, laid, rng);
    const taps = puzzle.par - puzzle.stencils.length;
    if (taps < difficulty.stencils) continue;
    if (colorGap(puzzle.target) < MIN_COLOR_GAP) continue;
    return puzzle;
  }
  return null;
};

export const generatePuzzle = (seed: string, difficulty: Difficulty): Puzzle => {
  const puzzle = tryGenerate(seed, difficulty);
  if (!puzzle) throw new Error(`could not generate a puzzle for seed ${seed}`);
  return puzzle;
};

/** Falls back to an easier level rather than leaving a day without a print. */
export const generateDaily = (dateKey: string): Puzzle => {
  const { level } = difficultyForDate(dateKey);
  for (const difficulty of DIFFICULTIES.slice(0, level).reverse()) {
    const puzzle = tryGenerate(`riso-daily-${dateKey}`, difficulty);
    if (puzzle) return puzzle;
  }
  throw new Error(`could not generate a daily for ${dateKey}`);
};
