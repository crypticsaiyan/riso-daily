import type { CrowdStats, Streak } from './api.ts';
import { addDays } from './dates.ts';

/** Share of other players who needed more moves than `moves`. */
export const beatShare = (crowd: CrowdStats, moves: number): number => {
  let worse = 0;
  let others = 0;
  for (const [m, count] of Object.entries(crowd.histogram)) {
    const n = Number.parseInt(m, 10);
    others += count;
    if (n > moves) worse += count;
  }
  others -= 1;
  return others > 0 ? worse / others : 1;
};

/**
 * Count a daily solve toward the streak. Solving the next day's puzzle extends it, skipping a
 * day resets it, and replaying an older daily leaves it alone.
 */
export const advanceStreak = (s: Streak, puzzleDate: string, today: string): Streak => {
  const next: Streak = { ...s, solved: s.solved + 1 };
  if (puzzleDate < addDays(today, -1)) return next;
  if (s.lastDate === null || puzzleDate > addDays(s.lastDate, 1)) {
    next.current = 1;
  } else if (puzzleDate === addDays(s.lastDate, 1)) {
    next.current = s.current + 1;
  } else {
    return next;
  }
  next.lastDate = puzzleDate;
  next.best = Math.max(next.best, next.current);
  return next;
};

export type Rank = 'Apprentice' | 'Printer' | 'Master Printer';

export const rankFor = (s: Streak): Rank | null => {
  if (s.best >= 30 || s.solved >= 50) return 'Master Printer';
  if (s.best >= 7 || s.solved >= 10) return 'Printer';
  return s.solved >= 1 ? 'Apprentice' : null;
};

export const flairFor = (s: Streak): string | null => {
  const rank = rankFor(s);
  return rank ? `${rank} · ${s.current}🔥` : null;
};
