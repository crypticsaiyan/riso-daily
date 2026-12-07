# Agent notes

Riso is a Devvit Web app that runs inside Reddit posts. See README.md for the game rules.

## Stack

- **Client:** React 19 and Vite, plain CSS (`src/client/index.css`). Runs in an iframe on reddit.com.
- **Server:** Hono on Devvit's serverless Node runtime. Uses `redis`, `reddit` and `context` from `@devvit/web/server`.
- **Shared:** `src/shared` holds the puzzle engine, generator and validation. Client and server run the same code.

## Layout

- `src/client`: one HTML entry per view. `splash.html` is the inline feed card (keep it light and tap-only); `game`, `shop`, `leaderboard` and `help` open in expanded mode. New entries must be mapped in `devvit.json`.
- `src/server/routes`: `api.ts` (client API), `scheduler.ts` (daily post cron), `menu.ts` (moderator actions), `triggers.ts`.
- `src/server/core`: Redis store, leaderboards, post creation and the share image.
- `src/shared/game`: engine, seeded daily generator, colour checks and a solver used in tests.
- `preview`: browser harness with a mock server, dev only.

## Rules

- Use `navigateTo` from `@devvit/web/client` instead of `window.location`, and `showToast` instead of `window.alert`.
- No inline scripts in HTML files.
- Every new menu item or scheduler endpoint needs a mapping in `devvit.json`.
- Devvit Web only. Do not use `@devvit/public-api` blocks code.
- Prefer type aliases, named exports, and no type casts.

## Commands

- `npm run check`: types, lint, unit tests and build. Run before every upload.
- `npm run test:unit`: unit tests only.
- `npm run preview`: UI in a normal browser at http://localhost:5199/preview/game.html.
- `npm run dev`: `devvit playtest` on the test subreddit.

Docs: https://developers.reddit.com/docs/llms.txt
