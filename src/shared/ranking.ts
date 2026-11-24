import { addDays } from './dates.ts';

const PAR_POINTS = 10;
const MAX_POINTS = 15;
const MIN_POINTS = 1;

/** Points for a daily, measured against par so a hard Sunday is worth as much as a gentle Monday. */
export const dailyPoints = (moves: number, par: number): number =>
  Math.min(MAX_POINTS, Math.max(MIN_POINTS, PAR_POINTS - (moves - par)));

/** The Monday that starts a date's week. */
export const weekKey = (date: string): string => {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
};

/** Only fresh dailies score, so nobody can climb by working through old posts. */
export const countsForWeek = (puzzleDate: string, today: string): boolean =>
  puzzleDate <= today && puzzleDate >= addDays(today, -1);

const MIN_MS_PER_MOVE = 250;

/** The clock runs on the player's device, so refuse times no hand could manage. */
export const fairMs = (ms: number, moves: number): number => Math.max(ms, moves * MIN_MS_PER_MOVE);
