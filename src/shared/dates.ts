/** All Riso dates are UTC day keys, YYYY-MM-DD. */

export const dateKey = (d: Date): string => d.toISOString().slice(0, 10);

export const addDays = (key: string, days: number): string => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return dateKey(d);
};

const EPOCH = Date.UTC(2026, 10, 1);

/** Riso No. 1 printed on 2026-11-01. */
export const dailyNumber = (key: string): number =>
  Math.round((new Date(`${key}T00:00:00Z`).getTime() - EPOCH) / 86_400_000) + 1;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const weekdayName = (key: string): string =>
  WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()] ?? '';
