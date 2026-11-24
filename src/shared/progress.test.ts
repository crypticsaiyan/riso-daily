import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Streak } from './api.ts';
import { advanceStreak, beatShare, flairFor, rankFor } from './progress.ts';

const fresh: Streak = { current: 0, best: 0, lastDate: null, solved: 0, prints: 0 };

describe('streaks', () => {
  it('starts at one', () => {
    const s = advanceStreak(fresh, '2026-12-01', '2026-12-01');
    assert.equal(s.current, 1);
    assert.equal(s.lastDate, '2026-12-01');
  });

  it('extends on the next day and keeps the best', () => {
    let s = advanceStreak(fresh, '2026-12-01', '2026-12-01');
    s = advanceStreak(s, '2026-12-02', '2026-12-02');
    s = advanceStreak(s, '2026-12-03', '2026-12-03');
    assert.equal(s.current, 3);
    assert.equal(s.best, 3);
  });

  it('resets after a missed day', () => {
    let s = advanceStreak(fresh, '2026-12-01', '2026-12-01');
    s = advanceStreak(s, '2026-12-02', '2026-12-02');
    s = advanceStreak(s, '2026-12-04', '2026-12-04');
    assert.equal(s.current, 1);
    assert.equal(s.best, 2);
  });

  it('lets yesterday count for late time zones', () => {
    let s = advanceStreak(fresh, '2026-12-01', '2026-12-01');
    s = advanceStreak(s, '2026-12-02', '2026-12-03');
    assert.equal(s.current, 2);
  });

  it('ignores old dailies for the streak but counts the solve', () => {
    const s0 = advanceStreak(fresh, '2026-12-05', '2026-12-05');
    const s = advanceStreak(s0, '2026-11-20', '2026-12-05');
    assert.equal(s.current, 1);
    assert.equal(s.solved, 2);
  });
});

describe('crowd', () => {
  it('reports the share of others who needed more moves', () => {
    const crowd = { solves: 5, histogram: { '8': 1, '9': 1, '12': 3 }, top: [] };
    assert.equal(beatShare(crowd, 9), 3 / 4);
  });

  it('counts a lone printer as beating everyone', () => {
    assert.equal(beatShare({ solves: 1, histogram: { '9': 1 }, top: [] }, 9), 1);
  });
});

describe('flair', () => {
  it('climbs through the ranks', () => {
    assert.equal(flairFor(fresh), null);
    assert.match(flairFor({ ...fresh, solved: 1, current: 1 }) ?? '', /^Apprentice/);
    assert.match(flairFor({ ...fresh, solved: 3, best: 7, current: 7 }) ?? '', /^Printer/);
    assert.match(flairFor({ ...fresh, solved: 50, current: 2 }) ?? '', /^Master Printer/);
  });
});

describe('rank', () => {
  it('names the tier behind the flair', () => {
    assert.equal(rankFor(fresh), null);
    assert.equal(rankFor({ ...fresh, solved: 1 }), 'Apprentice');
    assert.equal(rankFor({ ...fresh, solved: 10 }), 'Printer');
    assert.equal(rankFor({ ...fresh, solved: 2, best: 30 }), 'Master Printer');
  });
});
