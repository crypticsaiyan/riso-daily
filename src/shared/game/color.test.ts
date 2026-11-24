import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { colorGap, MIN_COLOR_GAP } from './color.ts';
import { encodeCounts, isSolved } from './engine.ts';
import { generateDaily } from './generate.ts';
import { solve } from './solve.ts';

const v = (teal: number, pink: number, yellow: number) => encodeCounts({ teal, pink, yellow });

describe('colour gap', () => {
  it('is wide between paper and one ink', () => {
    assert.ok(colorGap([v(0, 0, 0), v(1, 0, 0)]) > 20);
  });

  it('is narrow between two very dark mixes', () => {
    assert.ok(colorGap([v(3, 2, 1), v(3, 2, 2)]) < MIN_COLOR_GAP);
  });

  it('ignores repeats and treats a single colour as unambiguous', () => {
    assert.equal(colorGap([v(1, 0, 0), v(1, 0, 0)]), Infinity);
  });

  it('holds for 120 dailies in every kind of vision', () => {
    for (let n = 0; n < 120; n++) {
      const day = new Date(Date.UTC(2026, 10, 24 + n)).toISOString().slice(0, 10);
      const gap = colorGap(generateDaily(day).target);
      assert.ok(gap >= MIN_COLOR_GAP, `${day} gap ${gap.toFixed(1)}`);
    }
  });
});

describe('sunday special', () => {
  const sundays = Array.from({ length: 52 }, (_, n) => new Date(Date.UTC(2026, 10, 29 + n * 7)).toISOString().slice(0, 10));

  it('is a solvable 7x7 with six stencils, all year', () => {
    for (const day of sundays) {
      const p = generateDaily(day);
      assert.equal(p.size, 7, day);
      assert.equal(p.stencils.length, 6, day);
      const solution = solve(p);
      assert.ok(solution && isSolved(p, solution), `${day} unsolved`);
    }
  });

  it('fits Reddit post data, which stops at 2 KB', () => {
    for (const day of sundays) {
      const post = { kind: 'daily', number: 999, date: day, label: 'Sunday special', author: 'a'.repeat(20), title: 't'.repeat(90), puzzle: generateDaily(day) };
      assert.ok(JSON.stringify(post).length < 1900, day);
    }
  });

  it('builds every day for a year', () => {
    for (let n = 0; n < 365; n++) generateDaily(new Date(Date.UTC(2026, 10, 24 + n)).toISOString().slice(0, 10));
  });
});
