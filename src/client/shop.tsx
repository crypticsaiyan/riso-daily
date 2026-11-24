import './index.css';

import { StrictMode, useCallback, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo, showToast } from '@devvit/web/client';
import { dateKey } from '../shared/dates';
import { colorGap, MIN_COLOR_GAP } from '../shared/game/color';
import { applyMove, composite, orient } from '../shared/game/engine';
import { checkLayout, MAX_STENCILS, MIN_STENCILS, randomShape } from '../shared/game/generate';
import type { Issue, LaidStencil } from '../shared/game/generate';
import { createRng } from '../shared/game/rng';
import { INKS } from '../shared/game/types';
import type { BoardState, Ink, Move, PieceState, Puzzle, Stencil } from '../shared/game/types';
import { DragGhost, Sheet, Tray } from './components/Board';
import { Char } from './components/Crew';
import { Icon } from './components/Icon';
import { GrainDefs, Wordmark } from './components/Ink';
import { SoundButton } from './components/SoundButton';
import { useBoard } from './hooks/useBoard';
import { ApiError, publishPrint } from './lib/api';
import { dayClass } from './lib/format';
import { sfx } from './lib/sound';

const ISSUE_TEXT: Record<Issue, string> = {
  'too-few-stencils': `Use at least ${MIN_STENCILS} stencils`,
  'too-many-stencils': `Use at most ${MAX_STENCILS} stencils`,
  'stencil-too-small': 'Every stencil needs 3 squares or more',
  'off-board': 'A stencil hangs off the paper',
  'no-overlap': 'Overlap more: mixed colours are the puzzle',
  'isolated-stencil': 'Every stencil must overlap another',
  'duplicate-shapes': 'Two stencils share a shape. Reshape one',
};

const rng = createRng(`shop-${Date.now()}`);

const freshStencil = (ink: Ink, size: number): Stencil => ({
  ink,
  cells: randomShape(rng, rng.int(4, size === 5 ? 6 : 7), size - 2),
});

const inTray = (): PieceState => ({ o: { rot: 0, flip: false }, at: null });

const starterSet = (size: number): Stencil[] => INKS.map((ink) => freshStencil(ink, size));

const SIZES = [5, 6];

export const Shop = () => {
  const [size, setSize] = useState(6);
  const [stencils, setStencils] = useState<Stencil[]>(() => starterSet(6));
  const [state, setState] = useState<BoardState>(() => stencils.map(inTray));
  const [title, setTitle] = useState('');
  const [publishing, setPublishing] = useState(false);
  const sheet = useRef<SVGSVGElement>(null);

  const puzzle: Puzzle = useMemo(() => ({ size, stencils, target: [], par: 0 }), [size, stencils]);

  const onMove = useCallback(
    (move: Move) => {
      const next = applyMove(puzzle, state, move);
      if (!next) return;
      setState(next);
      if (move.t === 'place') sfx.place();
      else if (move.t === 'lift') sfx.lift();
      else sfx.turn();
    },
    [puzzle, state]
  );

  const board = useBoard({ puzzle, state, onMove, locked: publishing, sheet });
  const { selected, setSelected } = board;

  const laid: LaidStencil[] = state.flatMap((p, i) => {
    const s = stencils[i];
    return s && p.at ? [{ ink: s.ink, cells: orient(s.cells, p.o), row: p.at.row, col: p.at.col }] : [];
  });
  const cleanTitle = title.replace(/\s+/g, ' ').trim();
  const unplaced = state.some((p) => !p.at);
  const firstIssue = checkLayout(size, laid)[0];
  const blocked = unplaced ? 'Put every stencil on the paper' : firstIssue ? ISSUE_TEXT[firstIssue] : null;
  const alike = !blocked && colorGap(composite(size, stencils, state)) < MIN_COLOR_GAP;
  const ready = !blocked && cleanTitle.length >= 3;
  const message =
    blocked ?? (alike ? 'Heads up: some colours look alike' : ready ? 'Ready for the press!' : 'Looking good. Now name your print');

  const setPiece = (i: number, stencil: Stencil) => setStencils(stencils.map((s, j) => (j === i ? stencil : s)));

  const cycleInk = (i: number) => {
    const s = stencils[i];
    if (s) setPiece(i, { ...s, ink: INKS[(INKS.indexOf(s.ink) + 1) % INKS.length] ?? 'teal' });
  };

  const reshape = (i: number) => {
    const s = stencils[i];
    if (!s) return;
    setPiece(i, freshStencil(s.ink, size));
    setState(state.map((p, j) => (j === i ? inTray() : p)));
  };

  const add = () => {
    setStencils([...stencils, freshStencil(INKS[stencils.length % INKS.length] ?? 'teal', size)]);
    setState([...state, inTray()]);
    setSelected(stencils.length);
  };

  const remove = (i: number) => {
    setStencils(stencils.filter((_, j) => j !== i));
    setState(state.filter((_, j) => j !== i));
    setSelected(null);
  };

  const changeSize = (n: number) => {
    if (n === size) return;
    const set = starterSet(n);
    setSize(n);
    setStencils(set);
    setState(set.map(inTray));
    setSelected(null);
  };

  const publish = async () => {
    setPublishing(true);
    try {
      const res = await publishPrint({ title: cleanTitle, size, laid });
      sfx.printed();
      showToast('Your print is live');
      navigateTo(res.url);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not publish the print');
    } finally {
      setPublishing(false);
    }
  };

  const none = selected === null;
  const sel = selected === null ? null : state[selected];

  return (
    <div className={`theme ${dayClass(dateKey(new Date()))}`}>
      <main className="screen game shop">
        <header className="top">
          <Wordmark />
          <h1>Print Shop</h1>
          <div className="sizes" role="radiogroup" aria-label="Paper size">
            {SIZES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={size === n} onClick={() => changeSize(n)}>
                {n}×{n}
              </button>
            ))}
          </div>
          <SoundButton />
        </header>

        <div className="say">
          <p aria-live="polite">{message}</p>
          <Char ink="pink" mood={ready ? 'joy' : alike ? 'worry' : 'wave'} />
        </div>

        <div className="machine">
          <Sheet puzzle={puzzle} board={board} sheet={sheet} />
        </div>

        <div className="dock">
          <Tray puzzle={puzzle} board={board} mood={(placed) => (placed ? 'sleep' : 'carry')}>
            {stencils.length < MAX_STENCILS ? (
              <button type="button" className="add" aria-label="Add a stencil" onClick={add}>
                <Icon name="join" />
              </button>
            ) : null}
          </Tray>
          <div className="tools six" role="group" aria-label="Stencil tools">
            <button type="button" disabled={none} onClick={() => selected !== null && onMove({ t: 'rot', i: selected })}>
              <Icon name="turn" />
              Turn
            </button>
            <button type="button" disabled={none} onClick={() => selected !== null && onMove({ t: 'flip', i: selected })}>
              <Icon name="flip" />
              Flip
            </button>
            <button type="button" disabled={none} onClick={() => selected !== null && cycleInk(selected)}>
              <Icon name="ink" />
              Ink
            </button>
            <button type="button" disabled={none} onClick={() => selected !== null && reshape(selected)}>
              <Icon name="shape" />
              Reshape
            </button>
            <button type="button" disabled={!sel?.at} onClick={() => selected !== null && onMove({ t: 'lift', i: selected })}>
              <Icon name="off" />
              Off
            </button>
            <button type="button" disabled={none || stencils.length <= MIN_STENCILS} onClick={() => selected !== null && remove(selected)}>
              <Icon name="trash" />
              Remove
            </button>
          </div>
          <div className="publish">
            <input value={title} maxLength={60} placeholder="Name your print" aria-label="Print title" onChange={(e) => setTitle(e.target.value)} />
            <button type="button" className="go" disabled={!ready || publishing} onClick={() => void publish()}>
              {publishing ? 'Printing' : 'Publish'}
            </button>
          </div>
        </div>
        <DragGhost puzzle={puzzle} board={board} />
      </main>
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GrainDefs />
      <Shop />
    </StrictMode>
  );
}
