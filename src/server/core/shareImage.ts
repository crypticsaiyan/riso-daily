import { media, redis } from '@devvit/web/server';
import type { Post } from '@devvit/web/server';
import shareImage from '../assets/share.jpg?inline';

/** Bump the version when the artwork changes, so it uploads again. */
const KEY = 'riso:share-image:v1';

/** Link previews need a Reddit-hosted image, so upload the bundled one once and remember its URL. */
const shareImageUrl = async (): Promise<string> => {
  const cached = await redis.get(KEY);
  if (cached) return cached;
  const { mediaUrl } = await media.upload({ url: shareImage, type: 'image' });
  await redis.set(KEY, mediaUrl);
  return mediaUrl;
};

/** Set after the post exists: a failed preview image must never stop a daily from going up. */
export const addShareImage = async (post: Post): Promise<void> => {
  try {
    await post.setCustomPostStyles({ shareImageUrl: await shareImageUrl() });
  } catch (error) {
    console.error('could not set share image', error);
  }
};
