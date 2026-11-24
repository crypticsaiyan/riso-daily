// Stand-in for @devvit/web/client so the UI can run in a plain browser during development.
import { dailyNumber, dateKey } from '../src/shared/dates';
import { difficultyForDate, generateDaily } from '../src/shared/game/generate';

const date = new URLSearchParams(location.search).get('date') ?? dateKey(new Date());
const number = dailyNumber(date);
const label = difficultyForDate(date).label;

export const context = {
  postId: `t3_preview_${date}`,
  username: 'preview_user',
  postData: {
    kind: 'daily',
    number,
    date,
    label,
    author: null,
    title: `Riso No. ${number}`,
    puzzle: generateDaily(date),
  },
};

export const requestExpandedMode = (_e: MouseEvent, entry: string) => {
  location.href = `/preview/${entry}.html${location.search}`;
};
export const exitExpandedMode = () => history.back();
export const navigateTo = (url: unknown) => console.log('navigateTo', url);
export const showLoginPrompt = () => console.log('login prompt');
export const showToast = (text: unknown) => {
  const el = document.createElement('div');
  el.textContent = typeof text === 'string' ? text : JSON.stringify(text);
  el.style.cssText =
    'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#222;color:#fff;padding:8px 14px;border-radius:8px;font:14px system-ui;z-index:99';
  document.body.append(el);
  setTimeout(() => el.remove(), 2500);
};
