import type { ReactNode, RefObject } from 'react';
import { bounds } from '../../shared/game/engine';
import type { Cell, Ink, Puzzle, Spot } from '../../shared/game/types';
import { PAD } from '../hooks/useBoard';
import type { BoardApi } from '../hooks/useBoard';
import { INK_NAME } from '../lib/palette';
import { Char } from './Crew';
import type { Mood } from './Crew';
import { Grid, Plate, StencilIcon, TargetInk } from './Ink';

type BoardPuzzle = Pick<Puzzle, 'size' | 'stencils'>;

type SheetProps = {
  puzzle: BoardPuzzle;
  board: BoardApi;
  sheet: RefObject<SVGSVGElement | null>;
  solved?: boolean;
  /** Shows this target instead of the stencils while the player holds Compare. */
  compare?: readonly number[] | null;
};

export const Sheet = ({ puzzle, board, sheet, solved = false, compare = null }: SheetProps) => {
  const { size, stencils } = puzzle;
  const { selected, shown, order, cellsOf, held } = board;
  const selectedAt = selected === null ? null : shown[selected]?.at;
  return (
    <div className="stage">
      <div className={`paper ${solved ? 'solved' : ''}`}>
        <svg
          ref={sheet}
          className="sheet"
          viewBox={`${-PAD} ${-PAD} ${size + PAD * 2} ${size + PAD * 2}`}
          onPointerDown={board.onSheetDown}
          role="img"
          aria-label={compare ? 'The print to match' : 'Your print'}
        >
          <Grid size={size} />
          {compare ? (
            <TargetInk size={size} target={compare} />
          ) : (
            <>
              <g className="layers">
                {order.map((i) => {
                  const s = stencils[i];
                  const at = shown[i]?.at;
                  if (!s || !at) return null;
                  return <Plate key={i} cells={cellsOf(i)} ink={s.ink} row={at.row} col={at.col} opacity={i === held ? 0.75 : 1} />;
                })}
              </g>
              {selected !== null && selectedAt && !solved ? <Outline cells={cellsOf(selected)} at={selectedAt} /> : null}
            </>
          )}
        </svg>
      </div>
    </div>
  );
};

const Outline = ({ cells, at }: { cells: Cell[]; at: Spot }) => {
  const has = new Set(cells.map(([r, c]) => `${r},${c}`));
  const d = cells
    .map(([r, c]) => {
      const x = at.col + c;
      const y = at.row + r;
      return (
        (has.has(`${r - 1},${c}`) ? '' : `M${x} ${y}h1`) +
        (has.has(`${r + 1},${c}`) ? '' : `M${x} ${y + 1}h1`) +
        (has.has(`${r},${c - 1}`) ? '' : `M${x} ${y}v1`) +
        (has.has(`${r},${c + 1}`) ? '' : `M${x + 1} ${y}v1`)
      );
    })
    .join('');
  return <path d={d} className="selection" fill="none" strokeWidth={0.075} strokeLinecap="round" strokeDasharray=".2 .14" />;
};

type TrayProps = {
  puzzle: BoardPuzzle;
  board: BoardApi;
  mood: (placed: boolean) => Mood;
  children?: ReactNode;
};

/** The crew, each holding a stencil until it goes on the paper. */
export const Tray = ({ puzzle, board, mood, children }: TrayProps) => (
  <div className="tray" role="group" aria-label="Stencils">
    {puzzle.stencils.map((s, i) => {
      const placed = Boolean(board.shown[i]?.at);
      const away = placed || board.held === i;
      const isSelected = board.selected === i;
      return (
        <button
          key={i}
          type="button"
          className={`slot ${isSelected ? 'is-selected' : ''}`}
          onPointerDown={board.onTrayDown(i)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') board.setSelected(isSelected ? null : i);
          }}
          aria-pressed={isSelected}
          aria-label={`${INK_NAME[s.ink]} stencil ${i + 1}${placed ? ', on the paper' : ''}`}
        >
          <span className="held">{away ? null : <StencilIcon cells={board.cellsOf(i)} ink={s.ink} />}</span>
          <Char ink={s.ink} mood={mood(placed)} delay={i * 180} />
        </button>
      );
    })}
    {children}
  </div>
);

/** The stencil under the finger while it is off the paper. */
export const DragGhost = ({ puzzle, board }: { puzzle: BoardPuzzle; board: BoardApi }) => {
  const { drag, cellsOf } = board;
  const ink: Ink | undefined = drag ? puzzle.stencils[drag.i]?.ink : undefined;
  if (!drag?.moved || drag.spot || !ink) return null;
  const cells = cellsOf(drag.i);
  const { h, w } = bounds(cells);
  return (
    <svg
      className="drag-ghost"
      viewBox={`0 0 ${w} ${h}`}
      style={{ left: drag.x - drag.offC * drag.unit, top: drag.y - drag.offR * drag.unit, width: w * drag.unit, height: h * drag.unit }}
      aria-hidden
    >
      <Plate cells={cells} ink={ink} />
    </svg>
  );
};
