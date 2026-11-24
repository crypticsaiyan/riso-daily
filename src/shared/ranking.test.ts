import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countsForWeek, dailyPoints, fairMs, weekKey } from './ranking.ts';

describe('weekly points', () => {
  it('gives ten for par, whatever the difficulty', () => {
    assert.equal(dailyPoints(7, 7), 10);
    assert.equal(dailyPoints(18, 18), 10);
  });
  it('rewards beating par and charges for extra moves', () => {
    assert.equal(dailyPoints(6, 7), 11);
    assert.equal(dailyPoints(10, 7), 7);
  });
  it('always pays something for finishing, and caps the bonus', () => {
    assert.equal(dailyPoints(400, 7), 1);
    assert.equal(dailyPoints(1, 30), 15);
  });
});

describe('week key', () => {
  it('is the Monday, with Sunday ending the week', () => {
    assert.equal(weekKey('2026-11-23'), '2026-11-23');
    assert.equal(weekKey('2026-11-24'), '2026-11-23');
    assert.equal(weekKey('2026-11-29'), '2026-11-23');
    assert.equal(weekKey('2026-11-30'), '2026-11-30');
  });
  it('works across a year end', () => assert.equal(weekKey('2027-01-01'), '2026-12-28'));
});

describe('what counts', () => {
  it('takes today and yesterday, but not old dailies or future ones', () => {
    assert.equal(countsForWeek('2026-11-24', '2026-11-24'), true);
    assert.equal(countsForWeek('2026-11-23', '2026-11-24'), true);
    assert.equal(countsForWeek('2026-11-22', '2026-11-24'), false);
    assert.equal(countsForWeek('2026-11-25', '2026-11-24'), false);
  });
});

describe('reported time', () => {
  it('cannot be faster than a hand can move', () => {
    assert.equal(fairMs(0, 10), 2500);
    assert.equal(fairMs(60_000, 10), 60_000);
  });
});
