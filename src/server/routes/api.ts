import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import { context, reddit, redis, settings } from '@devvit/web/server';
import type {
  ErrorResponse,
  LeaderboardResponse,
  PrintResponse,
  PuzzleResponse,
  RisoPost,
  ShareResponse,
  SolveResponse,
} from '../../shared/api';
import { dateKey } from '../../shared/dates';
import { replay } from '../../shared/game/engine';
import { buildPuzzle, checkLayout } from '../../shared/game/generate';
import { createRng } from '../../shared/game/rng';
import { advanceStreak, beatShare, flairFor } from '../../shared/progress';
import { countsForWeek, dailyPoints, fairMs } from '../../shared/ranking';
import { parseLaid, parseMoves, parseRisoPost } from '../../shared/validate';
import { addWeekPoints, getLeaderboard, saveBestStreak } from '../core/leaderboard';
import { submitRisoPost, subredditName, todayKey } from '../core/post';
import { getCrowd, getSolve, getStreak, keys, recordSolve, saveStreak } from '../core/store';

export const api = new Hono();

const fail = (c: HonoContext, message: string, status: 400 | 401 | 404 | 409 | 429 | 500 = 400) =>
  c.json<ErrorResponse>({ type: 'error', message }, status);

const currentPost = (): { postId: NonNullable<typeof context.postId>; post: RisoPost } | null => {
  const { postId } = context;
  const post = parseRisoPost(context.postData);
  return postId && post ? { postId, post } : null;
};

api.get('/puzzle', async (c) => {
  const current = currentPost();
  if (!current) return fail(c, 'This post has no Riso print attached', 404);
  const username = (await reddit.getCurrentUsername()) ?? null;
  const [mine, streak, crowd] = await Promise.all([
    username ? getSolve(current.postId, username) : Promise.resolve(null),
    username ? getStreak(username) : Promise.resolve(null),
    getCrowd(current.postId),
  ]);
  return c.json<PuzzleResponse>({ type: 'puzzle', post: current.post, username, mine, streak, crowd });
});

const setFlair = async (username: string, text: string) => {
  const enabled = await settings.get<boolean>('awardFlair');
  if (enabled === false) return;
  try {
    await reddit.setUserFlair({
      subredditName: subredditName(),
      username,
      text,
      backgroundColor: '#00838A',
      textColor: 'light',
    });
  } catch (error) {
    console.error('could not set flair', error);
  }
};

api.post('/solve', async (c) => {
  const current = currentPost();
  if (!current) return fail(c, 'This post has no Riso print attached', 404);
  const username = await reddit.getCurrentUsername();
  if (!username) return fail(c, 'Log in to save your print', 401);

  const body: unknown = await c.req.json();
  const rawMoves = typeof body === 'object' && body !== null && 'moves' in body ? body.moves : null;
  const rawMs = typeof body === 'object' && body !== null && 'ms' in body ? body.ms : null;
  const moves = parseMoves(rawMoves);
  if (!moves) return fail(c, 'Move log is malformed');
  const reportedMs = typeof rawMs === 'number' && Number.isFinite(rawMs) ? Math.max(0, Math.round(rawMs)) : 0;

  const result = replay(current.post.puzzle, moves);
  if (!result.ok) return fail(c, result.error);
  if (!result.solved) return fail(c, 'That print does not match yet');

  const record = { moves: result.moves, ms: fairMs(reportedMs, result.moves), at: Date.now() };
  const fresh = await recordSolve(current.postId, username, record);
  const mine = fresh ? record : ((await getSolve(current.postId, username)) ?? record);

  let streak = await getStreak(username);
  let flair: string | null = null;
  let points: number | null = null;
  if (fresh && current.post.kind === 'daily') {
    streak = advanceStreak(streak, current.post.date, todayKey());
    await saveStreak(username, streak);
    await saveBestStreak(username, streak.best);
    if (countsForWeek(current.post.date, todayKey())) {
      points = dailyPoints(record.moves, current.post.puzzle.par);
      await addWeekPoints(username, current.post.date, points);
    }
    flair = flairFor(streak);
    if (flair) await setFlair(username, flair);
  }

  const crowd = await getCrowd(current.postId);
  return c.json<SolveResponse>({
    type: 'solve',
    mine,
    beat: beatShare(crowd, mine.moves),
    streak,
    crowd,
    flair,
    points,
  });
});

api.get('/leaderboard', async (c) => {
  const { postId } = context;
  if (!postId) return fail(c, 'Open this from a Riso post', 404);
  const username = (await reddit.getCurrentUsername()) ?? null;
  return c.json<LeaderboardResponse>(await getLeaderboard(postId, username, todayKey()));
});

const formatTime = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

api.post('/share', async (c) => {
  const current = currentPost();
  if (!current) return fail(c, 'This post has no Riso print attached', 404);
  const username = await reddit.getCurrentUsername();
  if (!username) return fail(c, 'Log in to share', 401);
  const mine = await getSolve(current.postId, username);
  if (!mine) return fail(c, 'Finish the print before sharing', 409);
  const streak = await getStreak(username);
  const { par } = current.post.puzzle;
  const diff = mine.moves - par;
  const vsPar = diff === 0 ? 'right on goal' : diff < 0 ? `${-diff} under goal` : `${diff} over goal`;
  const fire = current.post.kind === 'daily' && streak.current > 1 ? ` · ${streak.current} day streak` : '';
  const text = `Printed in ${mine.moves} moves (${vsPar}) in ${formatTime(mine.ms)}${fire}`;
  await reddit.submitComment({ id: current.postId, text, runAs: 'USER' });
  return c.json<ShareResponse>({ type: 'share', ok: true });
});

api.post('/subscribe', async (c) => {
  await reddit.subscribeToCurrentSubreddit();
  return c.json({ type: 'subscribe', ok: true });
});

const cleanTitle = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const title = raw.replace(/\s+/g, ' ').trim().slice(0, 60);
  return title.length >= 3 ? title : null;
};

api.post('/print', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return fail(c, 'Log in to publish a print', 401);

  const body: unknown = await c.req.json();
  if (typeof body !== 'object' || body === null) return fail(c, 'Missing print');
  const title = cleanTitle('title' in body ? body.title : null);
  const size = 'size' in body ? body.size : null;
  const laid = parseLaid('laid' in body ? body.laid : null);
  if (!title) return fail(c, 'Give your print a title (3 to 60 characters)');
  if (size !== 5 && size !== 6) return fail(c, 'Board must be 5 or 6 wide');
  if (!laid) return fail(c, 'Stencils are malformed');
  const issues = checkLayout(size, laid);
  if (issues.length > 0) return fail(c, `Print is not ready: ${issues.join(', ')}`);

  const cooldown = await redis.get(keys.printCooldown(username));
  if (cooldown) return fail(c, 'One print every 10 minutes, the press needs to cool down', 429);

  const puzzle = buildPuzzle(size, laid, createRng(`${username}-${Date.now()}`));
  const post = await submitRisoPost(
    {
      kind: 'print',
      number: 0,
      date: dateKey(new Date()),
      label: 'Community print',
      author: username,
      title: `Print: ${title} (by u/${username})`,
      puzzle,
    },
    username
  );

  const streak = await getStreak(username);
  await Promise.all([
    redis.zAdd(keys.prints, { member: post.id, score: Date.now() }),
    redis.set(keys.printCooldown(username), '1', { expiration: new Date(Date.now() + 10 * 60_000) }),
    saveStreak(username, { ...streak, prints: streak.prints + 1 }),
  ]);

  return c.json<PrintResponse>({
    type: 'print',
    postId: post.id,
    url: `https://reddit.com/r/${subredditName()}/comments/${post.id.replace('t3_', '')}`,
  });
});
