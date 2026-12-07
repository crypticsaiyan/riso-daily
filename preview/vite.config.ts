import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { dailyNumber, dateKey } from '../src/shared/dates';
import { difficultyForDate, generateDaily } from '../src/shared/game/generate';
import { replay } from '../src/shared/game/engine';
import { parseMoves } from '../src/shared/validate';
import { dailyPoints } from '../src/shared/ranking';

const root = fileURLToPath(new URL('..', import.meta.url));

const histogram: Record<string, number> = { '9': 3, '10': 8, '11': 14, '12': 22, '13': 17, '14': 9, '16': 5, '19': 2 };
let mine: { moves: number; ms: number; at: number } | null = null;

const postFor = (date: string) => ({
  kind: 'daily',
  number: dailyNumber(date),
  date,
  label: difficultyForDate(date).label,
  author: null,
  title: `Riso No. ${dailyNumber(date)}`,
  puzzle: generateDaily(date),
});

const crowd = () => ({
  solves: Object.values(histogram).reduce((a, b) => a + b, 0),
  histogram,
  top: [
    { username: 'inkwell', moves: 9, ms: 61000 },
    { username: 'drumroll', moves: 9, ms: 74000 },
    { username: 'misregister', moves: 10, ms: 58000 },
  ],
});

/** Fake server so the preview can run the full play loop. */
const mockApi = (): Plugin => ({
  name: 'riso-mock-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next();
      const url = new URL(req.url, 'http://x');
      const date = new URL(req.headers.referer ?? 'http://x').searchParams.get('date') ?? dateKey(new Date());
      const send = (status: number, body: unknown) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
      };
      let body = '';
      for await (const chunk of req) body += chunk;
      const post = postFor(date);
      if (url.pathname === '/api/puzzle') {
        return send(200, {
          type: 'puzzle',
          post,
          username: 'preview_user',
          mine,
          streak: { current: 3, best: 5, lastDate: date, solved: 12, prints: 1 },
          crowd: crowd(),
        });
      }
      if (url.pathname === '/api/solve') {
        const parsed: unknown = JSON.parse(body || '{}');
        const moves = parseMoves(typeof parsed === 'object' && parsed && 'moves' in parsed ? parsed.moves : null);
        if (!moves) return send(400, { type: 'error', message: 'bad moves' });
        const r = replay(post.puzzle, moves);
        if (!r.ok || !r.solved) return send(400, { type: 'error', message: 'not solved' });
        mine = { moves: r.moves, ms: 83000, at: Date.now() };
        histogram[String(r.moves)] = (histogram[String(r.moves)] ?? 0) + 1;
        const c = crowd();
        const worse = Object.entries(histogram).reduce((a, [m, n]) => (Number(m) > r.moves ? a + n : a), 0);
        return send(200, {
          type: 'solve',
          mine,
          beat: worse / (c.solves - 1),
          streak: { current: 4, best: 5, lastDate: date, solved: 13, prints: 1 },
          crowd: c,
          flair: 'Printer · 4🔥',
          points: dailyPoints(r.moves, post.puzzle.par),
        });
      }
      if (url.pathname === '/api/leaderboard') {
        const names = ['inkwell', 'drumroll', 'misregister', 'halftone_hal', 'overprint', 'a_very_long_name_20ch', 'squeegee', 'cmyk_kid', 'paperjam', 'dot_gain'];
        const board = (v: (i: number) => number, ms: boolean, place: number) => ({
          rows: names.map((username, i) => ({ place: i + 1, username, value: v(i), ms: ms ? 58000 + i * 7000 : null })),
          me: { place, username: place <= 10 ? (names[place - 1] ?? '') : 'preview_user', value: v(place - 1), ms: ms ? 83000 : null },
          players: 84,
        });
        return send(200, { type: 'leaderboard', print: board((i) => 9 + Math.floor(i / 2), true, 23), week: board((i) => 68 - i * 4, false, 5), streaks: url.searchParams.has('empty') ? { rows: [], me: null, players: 0 } : board((i) => Math.max(1, 31 - i * 3), false, 12) });
      }
      if (url.pathname === '/api/share' || url.pathname === '/api/subscribe') return send(200, { type: 'share', ok: true });
      if (url.pathname === '/api/print') return send(200, { type: 'print', postId: 't3_new', url: 'https://reddit.com' });
      return send(404, { type: 'error', message: 'unknown' });
    });
  },
});

export default defineConfig({
  root,
  plugins: [react(), tailwind(), mockApi()],
  resolve: { alias: { '@devvit/web/client': fileURLToPath(new URL('./mock-client.ts', import.meta.url)) } },
  server: { port: 5199, strictPort: true },
});
