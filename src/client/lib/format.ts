export const formatTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Each weekday has its own colours; see `.d0` to `.d6` in index.css. */
export const dayClass = (date: string) => `d${new Date(`${date}T00:00:00Z`).getUTCDay()}`;
