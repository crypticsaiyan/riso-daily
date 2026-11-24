import { redis } from '@devvit/web/server';
import type { Board, BoardRow, LeaderboardResponse } from '../../shared/api';
import { weekKey } from '../../shared/ranking';
import { fromTopScore, keys } from './store';

const TOP = 10;
const WEEK_TTL_SECONDS = 35 * 86_400;

/** Every board is a sorted set where the lowest score is the best player. */
const readBoard = async (
  key: string,
  username: string | null,
  toRow: (score: number) => Pick<BoardRow, 'value' | 'ms'>
): Promise<Board> => {
  const [top, players, rank, score] = await Promise.all([
    redis.zRange(key, 0, TOP - 1, { by: 'rank' }),
    redis.zCard(key),
    username ? redis.zRank(key, username) : undefined,
    username ? redis.zScore(key, username) : undefined,
  ]);
  const me =
    username !== null && rank !== undefined && score !== undefined
      ? { place: rank + 1, username, ...toRow(score) }
      : null;
  return {
    rows: top.map((entry, i) => ({ place: i + 1, username: entry.member, ...toRow(entry.score) })),
    me,
    players,
  };
};

const negated = (score: number) => ({ value: -score, ms: null });

export const getLeaderboard = async (postId: string, username: string | null, today: string): Promise<LeaderboardResponse> => {
  const [print, week, streaks] = await Promise.all([
    readBoard(keys.top(postId), username, (score) => {
      const { moves, ms } = fromTopScore(score);
      return { value: moves, ms };
    }),
    readBoard(keys.week(weekKey(today)), username, negated),
    readBoard(keys.bestStreaks, username, negated),
  ]);
  return { type: 'leaderboard', print, week, streaks };
};

export const addWeekPoints = async (username: string, puzzleDate: string, points: number): Promise<void> => {
  const key = keys.week(weekKey(puzzleDate));
  await redis.zIncrBy(key, username, -points);
  await redis.expire(key, WEEK_TTL_SECONDS);
};

export const saveBestStreak = async (username: string, best: number): Promise<void> => {
  if (best > 0) await redis.zAdd(keys.bestStreaks, { member: username, score: -best });
};
