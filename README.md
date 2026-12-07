# Riso

[![CI](https://github.com/crypticsaiyan/riso-daily/actions/workflows/ci.yaml/badge.svg)](https://github.com/crypticsaiyan/riso-daily/actions/workflows/ci.yaml)

A daily print puzzle for Reddit, built on Devvit Web for Reddit's Game of the Day hackathon.

**Play:** [r/RisoDaily](https://www.reddit.com/r/RisoDaily/) · **App:** [developers.reddit.com/apps/riso-daily](https://developers.reddit.com/apps/riso-daily)

![Riso: stack the ink, match the print](docs/images/cover.jpg)

Every day the subreddit gets one print: a small sheet where blue, pink and yellow ink overlap into indigo, green and orange. The ink crew holds the stencils that made it, scrambled. Drag them onto the paper, turn and flip them, and stack them until your copy matches. Fewer moves is better.

## How to play

1. Look at **the print** at the top. Every colour is one ink or a mix:
   blue + pink = indigo, blue + yellow = green, pink + yellow = orange. The same ink twice prints darker.
2. **Drag** a stencil from the tray onto the paper, or select it and tap a spot on the paper.
3. Tap a stencil on the paper to select it, tap it again (or press **Turn**) to rotate. **Flip** mirrors it. Drag it off the paper to take it back.
4. Hold **Compare** to see the original on your paper.
5. When every square matches, the print is pulled. Your moves are compared with everyone else's.

Keyboard: `1`-`6` select a stencil, `R` turns, `F` flips, `Backspace` takes it off, `Esc` deselects.

## The daily loop

- A new numbered print posts at 00:01 UTC. Monday is gentle and the week ramps up to the Sunday special, a 7x7 with six stencils.
- Each print has a goal: the fewest moves the generator knows. Every move counts: placing, turning, flipping, lifting.
- Solving dailies on consecutive days builds a streak. Streaks and solve counts earn user flair: Apprentice, Printer, Master Printer (moderators can switch flair off in the app settings).
- The generator skips any print whose colours are too alike, checked for normal, red-blind, green-blind and blue-blind vision.
- The result card shows your moves against the goal, a histogram of the whole subreddit's moves, the fastest printers, and buttons to share your result as a comment or join the subreddit.

## The leaderboard

- **Daily:** fewest moves on this print, ties broken by time.
- **Week:** points from each daily. Matching the goal is worth 10, every move better adds one (up to 15), every extra move costs one (down to 1). Only today's and yesterday's dailies count, and only a first solve.
- **Streaks:** the longest run of dailies in a row.

The top ten show on each board, and players always see their own place.

## Help

The ? button on the feed card and in the game opens How to, Rules and FAQ pages.

## The Print Shop

Anyone can design a print. Lay two to six stencils on the paper so they overlap, title it, and publish. The app checks that every stencil overlaps another and that no two share a shape, and warns when colours look alike. Players get your print to copy, with the stencils scrambled, so every community print is solvable by construction.

On Saturdays, the top-voted community print from the past week becomes the daily, credited to its designer. Moderators can also feature one on demand.

## Moderator menu

- **Riso: post today's daily**, if the scheduler has not already posted it.
- **Riso: post a practice print**, a random print outside the daily streak.
- **Riso: feature top community print**, makes this week's best print today's daily.

## Fair play

The client sends its full move log. The server replays it with the same engine before recording a solve, so a move count always comes from a real, legal solution, and each player's first solve is the one that counts. Times come from the player's device and only break ties; impossibly fast ones are raised to a floor.

## Screens

| Inks mix where they overlap              | See how your sub printed                              | Design a print for your sub         |
| ---------------------------------------- | ----------------------------------------------------- | ----------------------------------- |
| ![Playing a print](docs/images/play.jpg) | ![Result card and leaderboard](docs/images/crowd.jpg) | ![Print Shop](docs/images/shop.jpg) |

## Development

```bash
npm install
npm run login        # devvit login, once
npm run dev          # devvit playtest on your test subreddit
npm run preview      # browser preview with a mock server, http://localhost:5199/preview/game.html
npm run check        # types, lint, unit tests, build
```

- `src/shared/game`: the puzzle engine (stencil transforms, ink compositing, move replay), the seeded daily generator, and a solver used in tests.
- `src/server`: Hono routes for puzzles, solves, sharing, publishing prints, the daily scheduler, and moderator menu actions. State lives in Redis.
- `src/client`: React views. `splash` is the inline feed card (tap only), `game` and `shop` open in expanded mode.
- `public/fonts`: Jersey 10 and Jersey 15, both under the SIL Open Font License (texts alongside). All other art is original and drawn in code.
- `preview`: a dev-only harness that swaps `@devvit/web/client` for a mock so the UI runs in a normal browser.

## License

Code is MIT, see [LICENSE](LICENSE). The Jersey 10 and Jersey 15 fonts in `public/fonts` are under the SIL Open Font License.
