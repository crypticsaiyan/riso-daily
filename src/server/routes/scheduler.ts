import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { postScheduledDaily } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily', async (c) => {
  try {
    const result = await postScheduledDaily();
    console.log('daily riso', JSON.stringify(result));
  } catch (error) {
    console.error('daily riso failed', error);
  }
  return c.json<TaskResponse>({}, 200);
});
