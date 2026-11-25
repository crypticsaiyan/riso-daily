import { context, reddit, redis } from '@devvit/web/server';
import type { Post } from '@devvit/web/server';
import type { RisoPost } from '../../shared/api';
import { dailyNumber, dateKey, weekdayName } from '../../shared/dates';
import { difficultyForDate, DIFFICULTIES, generateDaily, generatePuzzle } from '../../shared/game/generate';
import type { Puzzle } from '../../shared/game/types';
import { parseRisoPost } from '../../shared/validate';
import { addShareImage } from './shareImage';
import { keys } from './store';

const STYLES = {
  backgroundColor: '#C4EFDBFF',
  backgroundColorDark: '#243042FF',
};

const fallbackText = (post: RisoPost) =>
  `${post.title}. Riso is a daily print puzzle: help the ink crew stack stencils until the overlaps match the print. Open this post in the Reddit app or on reddit.com to play.`;

const toPostData = (post: RisoPost) => ({
  kind: post.kind,
  number: post.number,
  date: post.date,
  label: post.label,
  author: post.author,
  title: post.title,
  puzzle: {
    size: post.puzzle.size,
    par: post.puzzle.par,
    target: post.puzzle.target,
    stencils: post.puzzle.stencils.map((s) => ({ ink: s.ink, cells: s.cells.map(([r, c]) => [r, c]) })),
  },
});

export const submitRisoPost = async (post: RisoPost, asUser: string | null = null): Promise<Post> => {
  const base = {
    title: post.title,
    entry: 'default',
    postData: toPostData(post),
    textFallback: { text: fallbackText(post) },
    styles: STYLES,
  };
  const created = asUser
    ? await reddit.submitCustomPost({ ...base, runAs: 'USER', userGeneratedContent: { text: post.title } })
    : await reddit.submitCustomPost(base);
  await addShareImage(created);
  return created;
};

export const dailyPost = (date: string, puzzle: Puzzle, author: string | null): RisoPost => {
  const number = dailyNumber(date);
  const label = author ? 'Community pick' : difficultyForDate(date).label;
  const by = author ? ` · print by u/${author}` : '';
  return {
    kind: 'daily',
    number,
    date,
    label,
    author,
    title: `Riso No. ${number} · ${weekdayName(date)} · ${label}${by}`,
    puzzle,
  };
};

export const isPostId = (id: string | undefined): id is `t3_${string}` => id?.startsWith('t3_') ?? false;

const LOCK_SECONDS = 120;

/**
 * Post the daily for `date` once. The counter lock stops the cron and a moderator's menu
 * click from both posting the same day. It expires, so a crash mid-post only blocks retries
 * for two minutes. `postId` is null while another request is still posting.
 */
export const ensureDaily = async (date: string, puzzle?: Puzzle, author: string | null = null) => {
  const posted = async () => {
    const id = await redis.hGet(keys.dailies, date);
    return isPostId(id) ? id : null;
  };
  const existing = await posted();
  if (existing) return { postId: existing, created: false };
  const lock = keys.dailyLock(date);
  const holders = await redis.incrBy(lock, 1);
  if (holders === 1) await redis.expire(lock, LOCK_SECONDS);
  if (holders > 1) {
    // Covers a crash between taking the lock and setting its expiry.
    if (!((await redis.expireTime(lock)) > 0)) await redis.expire(lock, LOCK_SECONDS);
    return { postId: await posted(), created: false };
  }
  try {
    const post = await submitRisoPost(dailyPost(date, puzzle ?? generateDaily(date), author));
    await redis.hSet(keys.dailies, { [date]: post.id });
    return { postId: post.id, created: true };
  } catch (error) {
    await redis.del(lock);
    throw error;
  }
};

export const todayKey = () => dateKey(new Date());

export const createPracticePost = async (): Promise<Post> => {
  const seed = `practice-${Date.now()}-${Math.random()}`;
  const difficulty = DIFFICULTIES[Math.floor(Math.random() * DIFFICULTIES.length)] ?? DIFFICULTIES[2];
  if (!difficulty) throw new Error('no difficulty');
  const date = todayKey();
  return submitRisoPost({
    kind: 'practice',
    number: 0,
    date,
    label: difficulty.label,
    author: null,
    title: `Riso practice print · ${difficulty.label}`,
    puzzle: generatePuzzle(seed, difficulty),
  });
};

/** Prints from the last week, best score first, skipping any already used as a daily. */
export const topCommunityPrint = async (): Promise<{ postId: string; post: RisoPost; score: number } | null> => {
  const since = Date.now() - 7 * 86_400_000;
  const recent = await redis.zRange(keys.prints, since, Date.now(), { by: 'score' });
  const featured = await redis.hGetAll(keys.featured);
  let best: { postId: string; post: RisoPost; score: number } | null = null;
  for (const { member } of recent) {
    if (featured?.[member] || !isPostId(member)) continue;
    try {
      const p = await reddit.getPostById(member);
      if (p.removed || p.spam) continue;
      const riso = parseRisoPost(await p.getPostData());
      if (!riso) continue;
      if (!best || p.score > best.score) best = { postId: member, post: riso, score: p.score };
    } catch (error) {
      console.error(`skipping print ${member}`, error);
    }
  }
  return best;
};

/** Turn the best recent community print into today's daily, crediting its designer. */
export const featureCommunityPrint = async (date: string, minScore: number) => {
  const pick = await topCommunityPrint();
  if (!pick || pick.score < minScore) return null;
  const result = await ensureDaily(date, pick.post.puzzle, pick.post.author);
  if (result.created) await redis.hSet(keys.featured, { [pick.postId]: date });
  return result.created ? { ...result, author: pick.post.author } : null;
};

/** Saturday dailies come from the community when a print earned enough upvotes. */
export const postScheduledDaily = async () => {
  const date = todayKey();
  const isSaturday = new Date(`${date}T00:00:00Z`).getUTCDay() === 6;
  if (isSaturday) {
    const featured = await featureCommunityPrint(date, 2);
    if (featured) return featured;
  }
  return ensureDaily(date);
};

export const subredditName = () => {
  const name = context.subredditName;
  if (!name) throw new Error('subredditName missing from context');
  return name;
};
