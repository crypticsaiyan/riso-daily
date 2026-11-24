export const INKS = ['teal', 'pink', 'yellow'] as const;
export type Ink = (typeof INKS)[number];

/** [row, col] */
export type Cell = [number, number];

export type Rot = 0 | 1 | 2 | 3;

export type Orientation = {
  rot: Rot;
  flip: boolean;
};

export type Stencil = {
  ink: Ink;
  /** Normalized cells of the stencil as it sits in the tray (its start orientation). */
  cells: Cell[];
};

/** Top-left of a stencil's oriented bounding box on the board. */
export type Spot = {
  row: number;
  col: number;
};

/** A stencil's current turn, and where it sits (null while it waits in the tray). */
export type PieceState = {
  o: Orientation;
  at: Spot | null;
};

export type Puzzle = {
  size: number;
  stencils: Stencil[];
  /** One encoded ink-count value per board cell, row-major. See encodeCounts. */
  target: number[];
  /** Fewest moves known to print the target. */
  par: number;
};

export type BoardState = PieceState[];

export type Move =
  | { t: 'place'; i: number; row: number; col: number }
  | { t: 'rot'; i: number }
  | { t: 'flip'; i: number }
  | { t: 'lift'; i: number };
