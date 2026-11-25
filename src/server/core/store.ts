import { redis } from '@devvit/web/server';
import type { CrowdStats, SolveRecord, Streak } from '../../shared/api';

/**
 * Redis layout (each subreddit install has its own namespace):
 *   riso:dailies            hash  date -> postId
 *   riso:daily-lock:{date}  counter, held while a daily is being posted
 *   riso:solves:{postId}    hash  username -> SolveRecord json
 *   riso:hist:{postId}      hash  moves -> players
 *   riso:top:{postId}       zset  username scored by moves then time
 *   riso:user:{username}    hash  streak fields
 *   riso:week:{monday}      zset  username scored by minus points, so the best rank first
 *   riso:best-streaks       zset  username scored by minus best streak
 *   riso:prints             zset  postId scored by creation time
 *   riso:featured           hash  print postId -> date it became a daily
 */
export const keys = {
  dailies: 'riso:dailies',
  dailyLock: (date: string) => `riso:daily-lock:${date}`,
  solves: (postId: string) => `riso:solves:${postId}`,
  hist: (postId: string) => `riso:hist:${postId}`,
  top: (postId: string) => `riso:top:${postId}`,
  user: (username: string) => `riso:user:${username}`,
  week: (monday: string) => `riso:week:${monday}`,
  bestStreaks: 'riso:best-streaks',
  prints: 'riso:prints',
  featured: 'riso:featured',
  printCooldown: (username: string) => `riso:print-cooldown:${username}`,
};

const MS_CAP = 9_999_999;

const MOVE_UNIT = 10_000_000;

const topScore = (moves: number, ms: number) => moves * MOVE_UNIT + Math.min(ms, MS_CAP);

export const fromTopScore = (score: number) => ({ moves: Math.floor(score / MOVE_UNIT), ms: score % MOVE_UNIT });

const parseSolve = (raw: string | undefined): SolveRecord | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const moves = 'moves' in v ? v.moves : undefined;
    const ms = 'ms' in v ? v.ms : undefined;
    const at = 'at' in v ? v.at : undefined;
    if (typeof moves !== 'number' || typeof ms !== 'number' || typeof at !== 'number') return null;
    return { moves, ms, at };
  } catch {
    return null;
  }
};

export const getSolve = async (postId: string, username: string): Promise<SolveRecord | null> =>
  parseSolve(await redis.hGet(keys.solves(postId), username));

/** Records a first solve. Returns false if this player already printed this post. */
export const recordSolve = async (postId: string, username: string, record: SolveRecord): Promise<boolean> => {
  const fresh = await redis.hSetNX(keys.solves(postId), username, JSON.stringify(record));
  if (!fresh) return false;
  await Promise.all([
    redis.hIncrBy(keys.hist(postId), String(record.moves), 1),
    redis.zAdd(keys.top(postId), { member: username, score: topScore(record.moves, record.ms) }),
  ]);
  return true;
};

export const getCrowd = async (postId: string): Promise<CrowdStats> => {
  const [hist, top] = await Promise.all([
    redis.hGetAll(keys.hist(postId)),
    redis.zRange(keys.top(postId), 0, 4, { by: 'rank' }),
  ]);
  const histogram: Record<string, number> = {};
  let solves = 0;
  for (const [moves, count] of Object.entries(hist ?? {})) {
    const n = Number.parseInt(count, 10);
    if (!Number.isFinite(n)) continue;
    histogram[moves] = n;
    solves += n;
  }
  return {
    solves,
    histogram,
    top: top.map((entry) => ({
      username: entry.member,
      ...fromTopScore(entry.score),
    })),
  };
};

const num = (v: string | undefined) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : 0;
};

export const getStreak = async (username: string): Promise<Streak> => {
  const raw = await redis.hGetAll(keys.user(username));
  return {
    current: num(raw?.current),
    best: num(raw?.best),
    lastDate: raw?.lastDate ? raw.lastDate : null,
    solved: num(raw?.solved),
    prints: num(raw?.prints),
  };
};

export const saveStreak = async (username: string, s: Streak): Promise<void> => {
  await redis.hSet(keys.user(username), {
    current: String(s.current),
    best: String(s.best),
    lastDate: s.lastDate ?? '',
    solved: String(s.solved),
    prints: String(s.prints),
  });
};
