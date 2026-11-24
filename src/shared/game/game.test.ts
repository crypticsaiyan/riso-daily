import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyMove,
  canonicalKey,
  composite,
  decodeCell,
  emptyState,
  encodeCounts,
  isSolved,
  minTaps,
  orient,
  replay,
  shapeKey,
  tapFlip,
  tapRotate,
} from './engine.ts';
import { buildPuzzle, checkLayout, DIFFICULTIES, generateDaily, generatePuzzle } from './generate.ts';
import type { LaidStencil } from './generate.ts';
import { createRng } from './rng.ts';
import { movesFor, solve } from './solve.ts';
import type { Cell, Orientation, Puzzle } from './types.ts';

const L: Cell[] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
];

const ALL: Orientation[] = [false, true].flatMap((flip) =>
  ([0, 1, 2, 3] as const).map((rot) => ({ rot, flip }))
);

const mirrorKey = (cells: readonly Cell[]) => {
  const w = Math.max(...cells.map(([, c]) => c)) + 1;
  return shapeKey(cells.map(([r, c]): Cell => [r, w - 1 - c]));
};

const rotateKey = (cells: readonly Cell[]) => {
  const h = Math.max(...cells.map(([r]) => r)) + 1;
  return shapeKey(cells.map(([r, c]): Cell => [c, h - 1 - r]));
};

describe('orientation', () => {
  it('has 8 distinct turns for an L', () => {
    assert.equal(new Set(ALL.map((o) => shapeKey(orient(L, o)))).size, 8);
  });

  it('tap rotate turns the visible shape a quarter clockwise', () => {
    for (const o of ALL) {
      assert.equal(shapeKey(orient(L, tapRotate(o))), rotateKey(orient(L, o)));
    }
  });

  it('tap flip mirrors the visible shape', () => {
    for (const o of ALL) {
      assert.equal(shapeKey(orient(L, tapFlip(o))), mirrorKey(orient(L, o)));
    }
  });

  it('counts the fewest taps', () => {
    assert.equal(minTaps(L, shapeKey(L)), 0);
    assert.equal(minTaps(L, shapeKey(orient(L, { rot: 1, flip: false }))), 1);
    assert.equal(minTaps(L, shapeKey(orient(L, { rot: 0, flip: true }))), 1);
    assert.equal(minTaps(L, shapeKey(orient(L, { rot: 2, flip: false }))), 2);
  });

  it('gives every turn of a shape the same canonical key', () => {
    const keys = new Set(ALL.map((o) => canonicalKey(orient(L, o))));
    assert.equal(keys.size, 1);
  });
});

describe('ink', () => {
  it('round trips counts', () => {
    for (let v = 0; v < 64; v++) {
      assert.equal(encodeCounts(decodeCell(v)), v);
    }
  });

  it('stacks inks where stencils overlap', () => {
    const square: Cell[] = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const printed = composite(
      3,
      [
        { ink: 'teal', cells: square },
        { ink: 'pink', cells: square },
      ],
      [
        { o: { rot: 0, flip: false }, at: { row: 0, col: 0 } },
        { o: { rot: 0, flip: false }, at: { row: 1, col: 1 } },
      ]
    );
    assert.deepEqual(decodeCell(printed[0] ?? -1), { teal: 1, pink: 0, yellow: 0 });
    assert.deepEqual(decodeCell(printed[4] ?? -1), { teal: 1, pink: 1, yellow: 0 });
    assert.deepEqual(decodeCell(printed[8] ?? -1), { teal: 0, pink: 1, yellow: 0 });
    assert.equal(printed[2], 0);
  });
});

const tinyLayout: LaidStencil[] = [
  { ink: 'teal', cells: L, row: 0, col: 0 },
  {
    ink: 'pink',
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 1],
    ],
    row: 1,
    col: 0,
  },
];

describe('moves', () => {
  const puzzle = buildPuzzle(4, tinyLayout, createRng('tiny'));

  it('rejects placing off the board', () => {
    const state = emptyState(puzzle);
    assert.equal(applyMove(puzzle, state, { t: 'place', i: 0, row: 3, col: 3 }), null);
  });

  it('rejects lifting a stencil that is in the tray', () => {
    assert.equal(applyMove(puzzle, emptyState(puzzle), { t: 'lift', i: 0 }), null);
  });

  it('rejects unknown stencils', () => {
    assert.equal(applyMove(puzzle, emptyState(puzzle), { t: 'rot', i: 9 }), null);
  });

  it('keeps a turned stencil on the board', () => {
    let state = emptyState(puzzle);
    for (const o of ALL) {
      const cells = orient(puzzle.stencils[0]?.cells ?? [], o);
      const h = Math.max(...cells.map(([r]) => r)) + 1;
      const w = Math.max(...cells.map(([, c]) => c)) + 1;
      state = applyMove(puzzle, emptyState(puzzle), { t: 'place', i: 0, row: 4 - h, col: 4 - w }) ?? state;
    }
    for (let n = 0; n < 8; n++) {
      const next = applyMove(puzzle, state, { t: n % 3 === 0 ? 'flip' : 'rot', i: 0 });
      assert.ok(next);
      state = next;
      const piece = state[0];
      assert.ok(piece?.at);
      const cells = orient(puzzle.stencils[0]?.cells ?? [], piece.o);
      for (const [r, c] of cells) {
        assert.ok(piece.at.row + r < 4 && piece.at.col + c < 4 && piece.at.row >= 0 && piece.at.col >= 0);
      }
    }
  });

  it('solves through a replayed move log', () => {
    const solution = solve(puzzle);
    assert.ok(solution);
    const result = replay(puzzle, movesFor(solution));
    assert.ok(result.ok);
    assert.equal(result.solved, true);
    assert.ok(result.moves >= puzzle.stencils.length);
  });

  it('rejects a log with an illegal move', () => {
    const result = replay(puzzle, [{ t: 'lift', i: 0 }]);
    assert.equal(result.ok, false);
  });
});

describe('layout checks', () => {
  it('accepts overlapping distinct stencils', () => {
    assert.deepEqual(checkLayout(4, tinyLayout), []);
  });

  it('flags stencils that never touch', () => {
    const apart: LaidStencil[] = [
      { ink: 'teal', cells: L, row: 0, col: 0 },
      { ink: 'pink', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], row: 0, col: 2 },
    ];
    const issues = checkLayout(5, apart);
    assert.ok(issues.includes('isolated-stencil'));
  });

  it('flags the same shape twice', () => {
    const twins: LaidStencil[] = [
      { ink: 'teal', cells: L, row: 0, col: 0 },
      { ink: 'pink', cells: orient(L, { rot: 1, flip: true }), row: 0, col: 0 },
    ];
    assert.ok(checkLayout(4, twins).includes('duplicate-shapes'));
  });

  it('flags stencils hanging off the board', () => {
    const off: LaidStencil[] = [{ ...tinyLayout[0]!, row: 2 }, tinyLayout[1]!];
    assert.ok(checkLayout(4, off).includes('off-board'));
  });
});

describe('daily generator', () => {
  const days = Array.from({ length: 21 }, (_, n) => {
    const d = new Date(Date.UTC(2026, 11, 1 + n));
    return d.toISOString().slice(0, 10);
  });

  it('is deterministic per date', () => {
    assert.deepEqual(generateDaily('2026-12-08'), generateDaily('2026-12-08'));
    assert.notDeepEqual(generateDaily('2026-12-08'), generateDaily('2026-12-09'));
  });

  it('always makes a solvable puzzle that needs turning', () => {
    for (const day of days) {
      const puzzle: Puzzle = generateDaily(day);
      const solution = solve(puzzle);
      assert.ok(solution, `no solution for ${day}`);
      assert.ok(isSolved(puzzle, solution));
      assert.ok(puzzle.par >= puzzle.stencils.length * 2, `${day} par ${puzzle.par} too low`);
    }
  });

  it('can build every difficulty', () => {
    for (const d of DIFFICULTIES) {
      const puzzle = generatePuzzle(`level-${d.level}`, d);
      assert.equal(puzzle.size, d.size);
      assert.equal(puzzle.stencils.length, d.stencils);
      assert.ok(solve(puzzle));
    }
  });
});
