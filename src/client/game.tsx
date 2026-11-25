import './index.css';

import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode, showLoginPrompt, showToast } from '@devvit/web/client';
import type { CrowdStats, RisoPost, SolveRecord, Streak } from '../shared/api';
import { applyMove, composite, decodeCell, emptyState, isSolved, replay } from '../shared/game/engine';
import { INKS } from '../shared/game/types';
import type { Move } from '../shared/game/types';
import { parseMoves, parseRisoPost } from '../shared/validate';
import { DragGhost, Sheet, Tray } from './components/Board';
import { Char, Loader, Mixes } from './components/Crew';
import type { Mood } from './components/Crew';
import { GuideHand, Icon } from './components/Icon';
import { GrainDefs, Print, Wordmark } from './components/Ink';
import { Help } from './components/Help';
import { Leaderboard } from './components/Leaderboard';
import { Result } from './components/Result';
import { SoundButton } from './components/SoundButton';
import { useBoard } from './hooks/useBoard';
import { ApiError, fetchPuzzle, shareResult, submitSolve, subscribe } from './lib/api';
import { dayClass } from './lib/format';
import { sfx } from './lib/sound';

type Saved = { moves: Move[]; elapsed: number };

const storageKey = () => `riso:progress:${context.postId ?? 'local'}`;

const loadSaved = (): Saved => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey()) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return { moves: [], elapsed: 0 };
    const moves = parseMoves('moves' in raw ? raw.moves : null) ?? [];
    const elapsed = 'elapsed' in raw && typeof raw.elapsed === 'number' ? raw.elapsed : 0;
    return { moves, elapsed };
  } catch {
    return { moves: [], elapsed: 0 };
  }
};

const save = (s: Saved) => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(s));
  } catch {
    // ignore blocked storage
  }
};

/** How long the crew celebrates before the result card. */
const CELEBRATE_MS = 1700;
const CONFETTI = 26;

type Done = { mine: SolveRecord; crowd: CrowdStats | null; streak: Streak | null; flair: string | null; points: number | null };

const Confetti = () => (
  <div className="confetti" aria-hidden>
    {Array.from({ length: CONFETTI }, (_, i) => (
      <i key={i} className={`ink-${INKS[i % INKS.length]}`} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 53) % 500}ms` }} />
    ))}
  </div>
);

type PlayProps = { post: RisoPost; paused: boolean; onBoard: () => void; onHelp: () => void; onDone: (done: Done) => void; onLoggedOut: () => void };

const Play = ({ post, paused, onBoard, onHelp, onDone, onLoggedOut }: PlayProps) => {
  const { puzzle } = post;
  const [saved] = useState(loadSaved);
  const [moves, setMoves] = useState<Move[]>(saved.moves);
  const [elapsed, setElapsed] = useState(saved.elapsed);
  const [comparing, setComparing] = useState(false);
  const submitted = useRef(false);
  const sheet = useRef<SVGSVGElement>(null);

  const state = useMemo(() => {
    const r = replay(puzzle, moves);
    return r.ok ? r.state : emptyState(puzzle);
  }, [puzzle, moves]);
  const solved = isSolved(puzzle, state);

  const doMove = useCallback(
    (move: Move) => {
      if (solved) return;
      const next = applyMove(puzzle, state, move);
      if (!next) return;
      setMoves([...moves, move]);
      if (move.t === 'place') sfx.place();
      else if (move.t === 'lift') sfx.lift();
      else sfx.turn();
      if (isSolved(puzzle, next)) sfx.printed();
    },
    [puzzle, state, moves, solved]
  );

  const board = useBoard({ puzzle, state, onMove: doMove, locked: solved || comparing, sheet });
  const { selected, setSelected } = board;

  // Active play time: counts only while the tab is visible and the print is unfinished.
  useEffect(() => {
    if (paused || solved || moves.length === 0) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setElapsed((e) => e + 1000);
    }, 1000);
    return () => window.clearInterval(t);
  }, [paused, solved, moves.length]);

  useEffect(() => save({ moves, elapsed }), [moves, elapsed]);

  // Runs for a fresh solve and for a solved board restored before it could be submitted.
  useEffect(() => {
    if (!solved || submitted.current) return;
    submitted.current = true;
    const finish = async () => {
      const celebrate = new Promise((resolve) => window.setTimeout(resolve, CELEBRATE_MS));
      let done: Done = { mine: { moves: moves.length, ms: elapsed, at: Date.now() }, crowd: null, streak: null, flair: null, points: null };
      try {
        const res = await submitSolve({ moves, ms: elapsed });
        done = { mine: res.mine, crowd: res.crowd, streak: res.streak, flair: res.flair, points: res.points };
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) onLoggedOut();
        else showToast('Could not save your print, but you finished it!');
      }
      await celebrate;
      onDone(done);
    };
    void finish();
  }, [solved, moves, elapsed, onDone, onLoggedOut]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= puzzle.stencils.length) setSelected(n - 1);
      else if (selected === null) return;
      else if (e.key === 'r' || e.key === 'R') doMove({ t: 'rot', i: selected });
      else if (e.key === 'f' || e.key === 'F') doMove({ t: 'flip', i: selected });
      else if (e.key === 'Backspace' || e.key === 'Delete') doMove({ t: 'lift', i: selected });
      else if (e.key === 'Escape') setSelected(null);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, puzzle.stencils.length, selected, setSelected, doMove]);

  const values = composite(puzzle.size, puzzle.stencils, board.shown);
  const allPlaced = board.shown.every((p) => p.at !== null);
  const differ = values.reduce((n, v, i) => (v === puzzle.target[i] ? n : n + 1), 0);
  const stuck = allPlaced && differ > 0 && !board.drag;
  const doubles = puzzle.target.some((v) => {
    const counts = decodeCell(v);
    return INKS.some((ink) => counts[ink] > 1);
  });

  const sel = selected === null ? null : state[selected];
  const hint = solved
    ? 'Perfect match!'
    : moves.length === 0
      ? 'Drag a stencil onto the paper'
      : stuck
        ? `So close! ${differ} square${differ === 1 ? '' : 's'} off`
        : sel?.at
          ? 'Tap it again to turn it'
          : sel
            ? 'Turn it, or drag it on'
            : 'Overlap inks to mix colours';
  const talker = puzzle.stencils[selected ?? 0]?.ink ?? 'teal';
  const talkerMood: Mood = solved ? 'joy' : stuck ? 'worry' : moves.length === 0 ? 'wave' : 'idle';

  return (
    <main className="screen game" inert={paused}>
      <header className="top">
        <Wordmark />
        <p className="pill">
          <span>
            <strong>{moves.length}</strong> moves
          </span>
          <span>goal {puzzle.par}</span>
        </p>
        <button type="button" className="icon-button" aria-label="Leaderboard" onClick={onBoard}>
          <Icon name="trophy" />
        </button>
        <button type="button" className="icon-button" aria-label="Help" onClick={onHelp}>
          <Icon name="help" />
        </button>
        <SoundButton />
      </header>

      <aside className="side">
        <div className="proof">
          <Print size={puzzle.size} target={puzzle.target} />
        </div>
        <div className="panel">
          <Mixes doubles={doubles} />
          <div className="say">
            <p aria-live="polite">{hint}</p>
            <Char ink={talker} mood={talkerMood} />
          </div>
        </div>
      </aside>

      <div className="machine">
        <Sheet puzzle={puzzle} board={board} sheet={sheet} solved={solved} compare={comparing ? puzzle.target : null} />
      </div>

      <div className="dock">
        <Tray puzzle={puzzle} board={board} mood={(placed) => (solved ? 'joy' : placed ? (stuck ? 'worry' : 'sleep') : 'carry')}>
          {moves.length === 0 && !board.drag ? <GuideHand /> : null}
        </Tray>
        <div className="tools" role="group" aria-label="Stencil tools">
          <button type="button" disabled={selected === null || solved} onClick={() => selected !== null && doMove({ t: 'rot', i: selected })}>
            <Icon name="turn" />
            Turn
          </button>
          <button type="button" disabled={selected === null || solved} onClick={() => selected !== null && doMove({ t: 'flip', i: selected })}>
            <Icon name="flip" />
            Flip
          </button>
          <button type="button" disabled={!sel?.at || solved} onClick={() => selected !== null && doMove({ t: 'lift', i: selected })}>
            <Icon name="off" />
            Take off
          </button>
          <button
            type="button"
            className={comparing ? 'on' : ''}
            aria-label="Hold to compare with the print"
            onPointerDown={() => setComparing(true)}
            onPointerUp={() => setComparing(false)}
            onPointerLeave={() => setComparing(false)}
            onPointerCancel={() => setComparing(false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon name="compare" />
            Compare
          </button>
        </div>
      </div>

      {solved ? <Confetti /> : null}
      <DragGhost puzzle={puzzle} board={board} />
    </main>
  );
};

/** Report a failed action, then let the button reset. */
const attempt = async (job: () => Promise<unknown>, ok: string, bad: string) => {
  try {
    await job();
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : bad);
    throw err;
  }
  showToast(ok);
};

export const Game = ({ initial }: { initial: RisoPost | null }) => {
  const [post, setPost] = useState<RisoPost | null>(initial);
  const [done, setDone] = useState<Done | null>(null);
  const [loggedIn, setLoggedIn] = useState(Boolean(context.username));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<'board' | 'help' | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPuzzle()
      .then((res) => {
        if (cancelled) return;
        setPost((p) => p ?? res.post);
        setLoggedIn(Boolean(res.username));
        const { mine } = res;
        if (mine) setDone((d) => d ?? { mine, crowd: res.crowd, streak: res.streak, flair: null, points: null });
      })
      .catch((err: unknown) => {
        if (!cancelled && !initial) setLoadError(err instanceof Error ? err.message : 'Could not load the print');
      });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const onLoggedOut = useCallback(() => setLoggedIn(false), []);
  const openBoard = useCallback(() => setOverlay('board'), []);
  const openHelp = useCallback(() => setOverlay('help'), []);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  if (loadError) return <main className="screen center">{loadError}</main>;
  if (!post) return <Loader text="Waking the ink crew" />;

  const openShop = (e: ReactMouseEvent) => requestExpandedMode(e.nativeEvent, 'shop', { title: 'Riso Print Shop' });

  return (
    <div className={`theme ${dayClass(post.date)}`}>
      {done ? (
        <main className="screen scrolls" inert={overlay !== null}>
          <Result
            post={post}
            mine={done.mine}
            crowd={done.crowd}
            streak={done.streak}
            flair={done.flair}
            points={done.points}
            onBoard={openBoard}
            onHelp={openHelp}
            loggedIn={loggedIn}
            onShare={() => attempt(shareResult, 'Posted to the comments', 'Could not post your comment')}
            onSubscribe={() => attempt(subscribe, "Joined. See you at tomorrow's print", 'Could not join')}
            onShop={openShop}
            onLogin={() => showLoginPrompt()}
          />
        </main>
      ) : (
        <Play post={post} paused={overlay !== null} onBoard={openBoard} onHelp={openHelp} onDone={setDone} onLoggedOut={onLoggedOut} />
      )}
      {overlay === 'board' ? <Leaderboard kind={post.kind} onClose={closeOverlay} /> : null}
      {overlay === 'help' ? <Help start={done ? 'rules' : 'play'} onClose={closeOverlay} /> : null}
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GrainDefs />
      <Game initial={parseRisoPost(context.postData)} />
    </StrictMode>
  );
}
