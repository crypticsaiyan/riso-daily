import type { LaidStencil } from './game/generate.ts';
import type { Move, Puzzle } from './game/types.ts';

export type PostKind = 'daily' | 'print' | 'practice';

/** Stored on every Riso post so the inline view can draw instantly without a server call. */
export type RisoPost = {
  kind: PostKind;
  /** Daily number, counting up from the first daily in the subreddit. */
  number: number;
  /** UTC date key, YYYY-MM-DD. */
  date: string;
  label: string;
  /** Username of the redditor who designed this print, if it came from the Print Shop. */
  author: string | null;
  title: string;
  puzzle: Puzzle;
};

export type SolveRecord = {
  moves: number;
  ms: number;
  at: number;
};

export type Streak = {
  current: number;
  best: number;
  lastDate: string | null;
  solved: number;
  prints: number;
};

export type CrowdStats = {
  solves: number;
  /** moves -> number of players who printed in that many moves */
  histogram: Record<string, number>;
  /** fastest finishes by moves, then time */
  top: { username: string; moves: number; ms: number }[];
};

export type PuzzleResponse = {
  type: 'puzzle';
  post: RisoPost;
  username: string | null;
  mine: SolveRecord | null;
  streak: Streak | null;
  crowd: CrowdStats;
};

export type SolveRequest = {
  moves: Move[];
  ms: number;
};

export type SolveResponse = {
  type: 'solve';
  mine: SolveRecord;
  /** Share of other players who needed more moves, 0..1. */
  beat: number;
  streak: Streak | null;
  crowd: CrowdStats;
  flair: string | null;
  /** Points added to this week's board, or null when this solve does not score. */
  points: number | null;
};

export type BoardRow = {
  place: number;
  username: string;
  /** Moves, points or days, depending on the board. */
  value: number;
  ms: number | null;
};

export type Board = {
  rows: BoardRow[];
  /** The player's own row, also when it is outside the top rows. */
  me: BoardRow | null;
  players: number;
};

export type LeaderboardResponse = {
  type: 'leaderboard';
  print: Board;
  week: Board;
  streaks: Board;
};

export type ShareResponse = { type: 'share'; ok: true };

export type PrintRequest = {
  title: string;
  size: number;
  laid: LaidStencil[];
};

export type PrintResponse = { type: 'print'; postId: string; url: string };

export type ErrorResponse = { type: 'error'; message: string };
