import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { bounds, clampSpot, orient } from '../../shared/game/engine';
import type { BoardState, Cell, Move, Puzzle, Spot } from '../../shared/game/types';

type Drag = {
  i: number;
  from: 'tray' | 'board';
  pointerId: number;
  /** Where inside the stencil the finger holds it, in cells. */
  offR: number;
  offC: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** Pixels per cell at drag time. */
  unit: number;
  moved: boolean;
  /** Snapped landing spot while over the paper. */
  spot: Spot | null;
};

/** Paper margin around the grid, in cells. */
export const PAD = 0.35;
const DRAG_THRESHOLD = 6;

type Options = {
  puzzle: Pick<Puzzle, 'size' | 'stencils'>;
  state: BoardState;
  onMove: (move: Move) => void;
  locked?: boolean;
  sheet: RefObject<SVGSVGElement | null>;
};

/** Selecting, dragging, tapping and turning stencils. Shared by the game and the Print Shop. */
export const useBoard = ({ puzzle, state, onMove, locked = false, sheet }: Options) => {
  const { size, stencils } = puzzle;
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const latest = useRef<Drag | null>(null);

  const cellsOf = useCallback(
    (i: number): Cell[] => {
      const s = stencils[i];
      const p = state[i];
      return s && p ? orient(s.cells, p.o) : [];
    },
    [stencils, state]
  );

  const toCells = useCallback(
    (x: number, y: number) => {
      const rect = sheet.current?.getBoundingClientRect();
      if (!rect) return null;
      const unit = rect.width / (size + PAD * 2);
      return { r: (y - rect.top) / unit - PAD, c: (x - rect.left) / unit - PAD, unit };
    },
    [sheet, size]
  );

  const landing = useCallback(
    (d: Drag): Spot | null => {
      const p = toCells(d.x, d.y);
      // A stencil held above the finger may still be on the paper when the finger is below it.
      const below = d.from === 'tray' ? 1.1 : 0.6;
      if (!p || p.r < -0.7 || p.c < -0.7 || p.r > size + below || p.c > size + 0.7) return null;
      return clampSpot(size, cellsOf(d.i), { row: Math.round(p.r - d.offR), col: Math.round(p.c - d.offC) });
    },
    [toCells, cellsOf, size]
  );

  const begin = (d: Drag) => {
    latest.current = d;
    setDrag(d);
  };

  const dragging = drag !== null;

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const d = latest.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD;
      const next: Drag = { ...d, x: e.clientX, y: e.clientY, moved };
      next.spot = moved ? landing(next) : null;
      latest.current = next;
      setDrag(next);
    };
    const end = (e: PointerEvent) => {
      const d = latest.current;
      if (!d || e.pointerId !== d.pointerId) return;
      latest.current = null;
      setDrag(null);
      if (e.type !== 'pointerup') return;
      if (!d.moved) {
        if (d.from === 'board' && selected === d.i) onMove({ t: 'rot', i: d.i });
        else setSelected(d.from === 'tray' && selected === d.i ? null : d.i);
        return;
      }
      setSelected(d.i);
      const at = state[d.i]?.at;
      if (d.spot) {
        if (!at || at.row !== d.spot.row || at.col !== d.spot.col) onMove({ t: 'place', i: d.i, ...d.spot });
      } else if (d.from === 'board') {
        onMove({ t: 'lift', i: d.i });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [dragging, landing, onMove, selected, state]);

  /** The selected stencil draws last, so it is on top for both looks and hit testing. */
  const order = stencils.map((_, i) => i).filter((i) => i !== selected);
  if (selected !== null && selected < stencils.length) order.push(selected);

  const onTrayDown = (i: number) => (e: ReactPointerEvent) => {
    if (locked) return;
    if (state[i]?.at) {
      setSelected(i);
      return;
    }
    e.preventDefault();
    const { h, w } = bounds(cellsOf(i));
    const lift = e.pointerType === 'touch' ? 0.7 : 0;
    begin({
      i,
      from: 'tray',
      pointerId: e.pointerId,
      offR: h / 2 + lift,
      offC: w / 2,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      unit: toCells(0, 0)?.unit ?? 40,
      moved: false,
      spot: null,
    });
  };

  const onSheetDown = (e: ReactPointerEvent) => {
    const p = toCells(e.clientX, e.clientY);
    if (!p || locked) return;
    const r = Math.floor(p.r);
    const c = Math.floor(p.c);
    const hit = [...order].reverse().find((i) => {
      const at = state[i]?.at;
      return at && cellsOf(i).some(([a, b]) => at.row + a === r && at.col + b === c);
    });
    const at = hit === undefined ? null : state[hit]?.at;
    if (hit !== undefined && at) {
      e.preventDefault();
      begin({
        i: hit,
        from: 'board',
        pointerId: e.pointerId,
        offR: p.r - at.row,
        offC: p.c - at.col,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        unit: p.unit,
        moved: false,
        spot: null,
      });
      return;
    }
    // Tapping empty paper drops the selected tray stencil there.
    if (selected !== null && state[selected] && !state[selected]?.at && r >= 0 && c >= 0 && r < size && c < size) {
      const cells = cellsOf(selected);
      const { h, w } = bounds(cells);
      onMove({ t: 'place', i: selected, ...clampSpot(size, cells, { row: r - Math.floor(h / 2), col: c - Math.floor(w / 2) }) });
      return;
    }
    setSelected(null);
  };

  /** The board as drawn right now, including a stencil hovering over its landing spot. */
  const held = drag?.moved ? drag.i : null;
  const shown: BoardState = state.map((p, i) => (i === held ? { o: p.o, at: drag?.spot ?? null } : p));

  return { selected, setSelected, drag, held, shown, order, cellsOf, onTrayDown, onSheetDown };
};

export type BoardApi = ReturnType<typeof useBoard>;
