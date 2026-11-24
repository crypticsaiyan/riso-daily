import type { RisoPost, PostKind } from './api.ts';
import type { LaidStencil } from './game/generate.ts';
import { INKS } from './game/types.ts';
import type { Cell, Ink, Move, Puzzle, Stencil } from './game/types.ts';

/** Runtime parsers for anything that crosses the network or comes out of storage. */

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

const isInk = (v: unknown): v is Ink => typeof v === 'string' && INKS.some((ink) => ink === v);

const parseCell = (v: unknown): Cell | null => {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const [r, c] = v;
  if (!isInt(r) || !isInt(c) || r < 0 || c < 0 || r > 16 || c > 16) return null;
  return [r, c];
};

const parseCells = (v: unknown): Cell[] | null => {
  if (!Array.isArray(v) || v.length === 0 || v.length > 64) return null;
  const out: Cell[] = [];
  for (const raw of v) {
    const cell = parseCell(raw);
    if (!cell) return null;
    out.push(cell);
  }
  return out;
};

const parseStencil = (v: unknown): Stencil | null => {
  if (!isObject(v) || !isInk(v.ink)) return null;
  const cells = parseCells(v.cells);
  return cells ? { ink: v.ink, cells } : null;
};

export const parsePuzzle = (v: unknown): Puzzle | null => {
  if (!isObject(v)) return null;
  const { size, par, target, stencils } = v;
  if (!isInt(size) || size < 3 || size > 10 || !isInt(par)) return null;
  if (!Array.isArray(target) || target.length !== size * size || !target.every(isInt)) return null;
  if (!Array.isArray(stencils) || stencils.length === 0 || stencils.length > 8) return null;
  const parsed: Stencil[] = [];
  for (const s of stencils) {
    const stencil = parseStencil(s);
    if (!stencil) return null;
    parsed.push(stencil);
  }
  return { size, par, target: target.filter(isInt), stencils: parsed };
};

const KINDS: readonly PostKind[] = ['daily', 'print', 'practice'];

export const parseRisoPost = (v: unknown): RisoPost | null => {
  if (!isObject(v)) return null;
  const { kind, number, date, label, author, title, puzzle } = v;
  const k = KINDS.find((x) => x === kind);
  if (!k || !isInt(number) || typeof date !== 'string' || typeof label !== 'string') return null;
  if (typeof title !== 'string' || !(author === null || typeof author === 'string')) return null;
  const p = parsePuzzle(puzzle);
  if (!p) return null;
  return { kind: k, number, date, label, author, title, puzzle: p };
};

export const parseMoves = (v: unknown): Move[] | null => {
  if (!Array.isArray(v)) return null;
  const out: Move[] = [];
  for (const m of v) {
    if (!isObject(m) || !isInt(m.i)) return null;
    if (m.t === 'place') {
      if (!isInt(m.row) || !isInt(m.col)) return null;
      out.push({ t: 'place', i: m.i, row: m.row, col: m.col });
    } else if (m.t === 'rot' || m.t === 'flip' || m.t === 'lift') {
      out.push({ t: m.t, i: m.i });
    } else {
      return null;
    }
  }
  return out;
};

export const parseLaid = (v: unknown): LaidStencil[] | null => {
  if (!Array.isArray(v) || v.length > 8) return null;
  const out: LaidStencil[] = [];
  for (const s of v) {
    if (!isObject(s) || !isInk(s.ink) || !isInt(s.row) || !isInt(s.col)) return null;
    const cells = parseCells(s.cells);
    if (!cells) return null;
    out.push({ ink: s.ink, cells, row: s.row, col: s.col });
  }
  return out;
};
