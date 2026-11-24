import { bounds, decodeCell } from '../../shared/game/engine';
import { INKS } from '../../shared/game/types';
import type { Cell, Ink } from '../../shared/game/types';
import { INK_OFFSET } from '../lib/palette';
import { outline } from '../lib/rough';

const TILES = [...INKS, 'navy'] as const;

/**
 * Speckled ink fills, from baked tiles so nothing re-runs a filter while dragging.
 * `g-*` is scaled for board cells and `c-*` for characters. Render once per page.
 */
export const GrainDefs = () => (
  <svg width="0" height="0" className="defs" aria-hidden>
    <defs>
      {TILES.flatMap((k) =>
        ([['g', 4], ['c', 150]] as const).map(([prefix, span]) => (
          <pattern key={prefix + k} id={`${prefix}-${k}`} patternUnits="userSpaceOnUse" width={span} height={span}>
            <image href={`/grain/${k}.webp`} width={span} height={span} preserveAspectRatio="none" />
          </pattern>
        ))
      )}
    </defs>
  </svg>
);

type PlateProps = { cells: readonly Cell[]; ink: Ink; row?: number; col?: number; opacity?: number };

/** One stencil's worth of ink, multiplied onto whatever is already on the paper. */
export const Plate = ({ cells, ink, row = 0, col = 0, opacity = 1 }: PlateProps) => (
  <path
    d={outline(cells)}
    transform={`translate(${col + INK_OFFSET[ink][0]} ${row + INK_OFFSET[ink][1]})`}
    fill={`url(#g-${ink})`}
    opacity={opacity}
    className="plate"
  />
);

export const Grid = ({ size }: { size: number }) => (
  <path
    d={Array.from({ length: size + 1 }, (_, i) => `M${i} 0V${size}M0 ${i}H${size}`).join('')}
    className="grid-lines"
    strokeWidth={0.025}
    fill="none"
  />
);

/** Layers of ink for a print, decoded from per-cell ink counts. */
export const TargetInk = ({ size, target }: { size: number; target: readonly number[] }) => (
  <g className="layers">
    {INKS.flatMap((ink) =>
      [1, 2, 3].map((layer) => {
        const cells: Cell[] = [];
        target.forEach((v, i) => {
          if (decodeCell(v)[ink] >= layer) cells.push([Math.floor(i / size), i % size]);
        });
        return cells.length > 0 ? <Plate key={`${ink}${layer}`} cells={cells} ink={ink} /> : null;
      })
    )}
  </g>
);

type PrintProps = { size: number; target: readonly number[]; grid?: boolean; label?: string };

export const Print = ({ size, target, grid = true, label = 'The print to match' }: PrintProps) => (
  <svg viewBox={`-.35 -.35 ${size + 0.7} ${size + 0.7}`} className="print" role="img" aria-label={label}>
    {grid ? <Grid size={size} /> : null}
    <TargetInk size={size} target={target} />
  </svg>
);

/** A single stencil on its own, for the tray. */
export const StencilIcon = ({ cells, ink }: { cells: readonly Cell[]; ink: Ink }) => {
  const { h, w } = bounds(cells);
  const span = Math.max(h, w, 3) + 0.3;
  return (
    <svg viewBox={`${(w - span) / 2} ${(h - span) / 2} ${span} ${span}`} className="stencil-icon" aria-hidden>
      <Plate cells={cells} ink={ink} />
    </svg>
  );
};

const LETTERS: [string, Ink, number, number][] = [
  ['111/101/110/101/101', 'teal', 0, 0],
  ['1/1/1/1/1', 'pink', 2.95, 0.22],
  ['111/100/111/001/111', 'yellow', 3.9, -0.12],
  ['111/101/101/101/111', 'teal', 6.85, 0.12],
];

const letterCells = (rows: string): Cell[] =>
  rows.split('/').flatMap((line, r) => [...line].flatMap((bit, c): Cell[] => (bit === '1' ? [[r, c]] : [])));

/** The logo: four overlapping stencils. */
export const Wordmark = () => (
  <svg viewBox="-.4 -.5 10.7 6" className="wordmark" role="img" aria-label="Riso">
    {LETTERS.map(([rows, ink, x, y], i) => (
      <path
        key={i}
        d={outline(letterCells(rows), 0.12, 0.06)}
        transform={`translate(${x} ${y})`}
        fill={`url(#g-${ink})`}
        stroke={`url(#g-${ink})`}
        strokeWidth={0.24}
        strokeLinejoin="round"
        className="plate"
      />
    ))}
  </svg>
);
