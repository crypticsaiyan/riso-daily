import { useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { CrowdStats, RisoPost, SolveRecord, Streak } from '../../shared/api';
import { beatShare, rankFor } from '../../shared/progress';
import { formatTime } from '../lib/format';
import { Char, Crew } from './Crew';
import { Icon } from './Icon';
import { Print } from './Ink';

const untilNextPrint = () => {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 1);
  const mins = Math.max(0, Math.round((next - now.getTime()) / 60_000));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
};

const MAX_BARS = 9;

const Histogram = ({ crowd, mine, par }: { crowd: CrowdStats; mine: number; par: number }) => {
  const entries = Object.entries(crowd.histogram)
    .map(([m, n]) => [Number.parseInt(m, 10), n] as const)
    .filter(([m]) => Number.isFinite(m));
  if (entries.length === 0) return null;
  const lo = Math.min(par, mine, ...entries.map(([m]) => m));
  const hi = Math.max(mine, ...entries.map(([m]) => m));
  const step = Math.max(1, Math.ceil((hi - lo + 1) / MAX_BARS));
  const bars = Array.from({ length: Math.ceil((hi - lo + 1) / step) }, (_, i) => {
    const from = lo + i * step;
    const to = from + step - 1;
    return { from, to, n: entries.reduce((a, [m, c]) => (m >= from && m <= to ? a + c : a), 0) };
  });
  const max = Math.max(1, ...bars.map((b) => b.n));
  return (
    <div className="hist" role="img" aria-label={`Moves everyone needed. You needed ${mine}.`}>
      {bars.map((b) => (
        <div key={b.from} className={mine >= b.from && mine <= b.to ? 'me' : ''}>
          <i style={{ height: `${(b.n / max) * 100}%` }} />
          <span>{step === 1 ? b.from : `${b.from}-${b.to}`}</span>
        </div>
      ))}
    </div>
  );
};

type ResultProps = {
  post: RisoPost;
  mine: SolveRecord;
  crowd: CrowdStats | null;
  streak: Streak | null;
  flair: string | null;
  points: number | null;
  loggedIn: boolean;
  onShare: () => Promise<void>;
  onSubscribe: () => Promise<void>;
  onBoard: () => void;
  onHelp: () => void;
  onShop: (e: ReactMouseEvent) => void;
  onLogin: () => void;
};

export const Result = ({ post, mine, crowd, streak, flair, points, loggedIn, onShare, onSubscribe, onBoard, onHelp, onShop, onLogin }: ResultProps) => {
  const [shared, setShared] = useState(false);
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState(untilNextPrint);

  useEffect(() => {
    const t = window.setInterval(() => setCountdown(untilNextPrint()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  /** The caller reports failures; the button just becomes usable again. */
  const run = async (job: () => Promise<void>, done: () => void) => {
    setBusy(true);
    try {
      await job();
      done();
    } catch {
      // reported by the caller
    } finally {
      setBusy(false);
    }
  };

  const { par, size, target } = post.puzzle;
  const diff = mine.moves - par;
  const rank = streak ? rankFor(streak) : null;

  return (
    <section className="result" aria-live="polite">
      <h1 className="title">PRINTED!</h1>
      <div className="show">
        <div className="framed">
          <Print size={size} target={target} grid={false} label="Your finished print" />
        </div>
        <Crew moods={['joy', 'joy', 'joy']} />
      </div>

      <div className="box">
        <div className="nums">
          <div>
            <strong>{mine.moves}</strong>moves
          </div>
          <div>
            <strong>{par}</strong>goal
          </div>
          <div>
            <strong>{formatTime(mine.ms)}</strong>time
          </div>
          {streak && post.kind === 'daily' ? (
            <div>
              <strong>{streak.current}</strong>day streak
            </div>
          ) : null}
        </div>
        <p className="points">{diff === 0 ? 'Right on goal!' : diff < 0 ? `${-diff} under goal!` : `${diff} over goal`}</p>
        {crowd && crowd.solves > 1 ? (
          <p>
            Fewer moves than {Math.round(beatShare(crowd, mine.moves) * 100)}% of {(crowd.solves - 1).toLocaleString()} other printers
          </p>
        ) : crowd ? (
          <p>You pulled the first print of this one!</p>
        ) : null}
        {points !== null ? <p className="points">+{points} points this week</p> : null}
        {crowd ? <Histogram crowd={crowd} mine={mine.moves} par={par} /> : null}
        {rank && post.kind === 'daily' ? (
          <div className="rank">
            <Char ink="pink" mood="joy" rank={rank} />
            <span>
              {flair ? 'Flair earned' : 'Your rank'}
              <strong>{rank}</strong>
            </span>
          </div>
        ) : null}
        {crowd && crowd.top.length > 0 ? (
          <ol className="top-list">
            {crowd.top.slice(0, 3).map((t) => (
              <li key={t.username}>
                <span>u/{t.username}</span>
                <span>
                  {t.moves} · {formatTime(t.ms)}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        <button type="button" className="board-button" onClick={onBoard}>
          <Icon name="trophy" />
          Leaderboard
        </button>
        <button type="button" className="help-link" onClick={onHelp}>
          How does scoring work?
        </button>
      </div>

      <div className="acts">
        {loggedIn ? (
          <button type="button" className="primary" disabled={shared || busy} onClick={() => void run(onShare, () => setShared(true))}>
            <Icon name="share" />
            {shared ? 'Shared in comments' : 'Share in comments'}
          </button>
        ) : (
          <button type="button" className="primary" onClick={onLogin}>
            Log in to save your streak
          </button>
        )}
        <button type="button" onClick={onShop}>
          <Icon name="shop" />
          Design a print
        </button>
        {loggedIn ? (
          <button type="button" disabled={joined || busy} onClick={() => void run(onSubscribe, () => setJoined(true))}>
            <Icon name="join" />
            {joined ? 'Joined' : 'Join for more'}
          </button>
        ) : null}
      </div>
      {post.kind === 'daily' ? <p className="next">Next print in {countdown}</p> : null}
    </section>
  );
};
