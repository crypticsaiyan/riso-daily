import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { createPracticePost, ensureDaily, featureCommunityPrint, subredditName, todayKey } from '../core/post';

export const menu = new Hono();

const postUrl = (postId: string) =>
  `https://reddit.com/r/${subredditName()}/comments/${postId.replace('t3_', '')}`;

const failed = (c: HonoContext, what: string, error: unknown) => {
  console.error(`${what} failed`, error);
  return c.json<UiResponse>({ showToast: `${what} failed` }, 400);
};

menu.post('/post-daily', async (c) => {
  try {
    const { postId, created } = await ensureDaily(todayKey());
    if (!postId) return c.json<UiResponse>({ showToast: "Today's Riso is being posted, try again in two minutes" });
    return c.json<UiResponse>({
      showToast: created ? "Today's Riso is up" : "Today's Riso was already posted",
      navigateTo: postUrl(postId),
    });
  } catch (error) {
    return failed(c, "Posting today's Riso", error);
  }
});

menu.post('/post-practice', async (c) => {
  try {
    const post = await createPracticePost();
    return c.json<UiResponse>({ navigateTo: postUrl(post.id) });
  } catch (error) {
    return failed(c, 'Posting a practice print', error);
  }
});

menu.post('/feature-print', async (c) => {
  try {
    const result = await featureCommunityPrint(todayKey(), 0);
    if (!result?.postId) {
      return c.json<UiResponse>({
        showToast: "No unused community print this week, or today's daily is already up",
      });
    }
    return c.json<UiResponse>({ navigateTo: postUrl(result.postId) });
  } catch (error) {
    return failed(c, 'Featuring a print', error);
  }
});
