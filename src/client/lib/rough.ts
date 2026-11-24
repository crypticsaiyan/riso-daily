import type { Cell } from '../../shared/game/types';

const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483589);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const fade = (t: number) => t * t * (3 - 2 * t);

const noise = (x: number, y: number, seed: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const dot = (gx: number, gy: number) => {
    const a = hash(gx, gy, seed) * Math.PI * 2;
    return Math.cos(a) * (x - gx) + Math.sin(a) * (y - gy);
  };
  const u = fade(x - xi);
  const v = fade(y - yi);
  const top = dot(xi, yi) * (1 - u) + dot(xi + 1, yi) * u;
  const bottom = dot(xi, yi + 1) * (1 - u) + dot(xi + 1, yi + 1) * u;
  return (top * (1 - v) + bottom * v) * 1.4;
};

type Point = [number, number];

const wobble = ([x, y]: Point, amp: number): Point => {
  const f = (s: number) => noise(x * 3.5, y * 3.5, s) + noise(x * 8, y * 8, s + 9) * 0.5;
  return [x + f(5) * amp, y + f(6) * amp];
};

type Edge = { x: number; y: number; dx: number; dy: number; used: boolean };

/** Walk the border of a cell shape into closed corner loops. Holes come out as their own loop. */
const loops = (cells: readonly Cell[]): Point[][] => {
  const has = new Set(cells.map(([r, c]) => `${r},${c}`));
  const from = new Map<string, Edge[]>();
  const add = (x: number, y: number, dx: number, dy: number) => {
    const k = `${x},${y}`;
    from.set(k, [...(from.get(k) ?? []), { x, y, dx, dy, used: false }]);
  };
  for (const [r, c] of cells) {
    if (!has.has(`${r - 1},${c}`)) add(c, r, 1, 0);
    if (!has.has(`${r},${c + 1}`)) add(c + 1, r, 0, 1);
    if (!has.has(`${r + 1},${c}`)) add(c + 1, r + 1, -1, 0);
    if (!has.has(`${r},${c - 1}`)) add(c, r + 1, 0, -1);
  }
  const out: Point[][] = [];
  for (const start of [...from.values()].flat()) {
    if (start.used) continue;
    const points: Point[] = [];
    let prev: Edge | null = null;
    let edge: Edge | undefined = start;
    while (edge && !edge.used) {
      const cur: Edge = edge;
      cur.used = true;
      if (!prev || prev.dx !== cur.dx || prev.dy !== cur.dy) points.push([cur.x, cur.y]);
      prev = cur;
      const next: Edge[] = (from.get(`${cur.x + cur.dx},${cur.y + cur.dy}`) ?? []).filter((n) => !n.used);
      edge = next.find((n) => n.dx === -cur.dy && n.dy === cur.dx) ?? next[0];
    }
    if (prev && prev.dx === start.dx && prev.dy === start.dy) points.shift();
    out.push(points);
  }
  return out;
};

const cache = new Map<string, string>();

/** SVG path around a cell shape with rounded, slightly uneven edges, like a hand-cut stencil. */
export const outline = (cells: readonly Cell[], radius = 0.1, amp = 0.028): string => {
  const key = `${radius}|${amp}|${cells.join(';')}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let d = '';
  for (const points of loops(cells)) {
    const n = points.length;
    const path: Point[] = [];
    points.forEach((p, i) => {
      const a = points[(i - 1 + n) % n] ?? p;
      const b = points[(i + 1) % n] ?? p;
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
      const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const along = (q: Point, l: number, m: number): Point => [p[0] + ((q[0] - p[0]) / l) * m, p[1] + ((q[1] - p[1]) / l) * m];
      const s = along(a, la, radius);
      const t = along(b, lb, radius);
      for (let k = 0; k <= 4; k++) {
        const u = k / 4;
        const w = [(1 - u) ** 2, 2 * u * (1 - u), u * u] as const;
        path.push([w[0] * s[0] + w[1] * p[0] + w[2] * t[0], w[0] * s[1] + w[1] * p[1] + w[2] * t[1]]);
      }
      for (let m = radius + 0.1; m < lb - radius; m += 0.1) path.push(along(b, lb, m));
    });
    d += path
      .map((p, k) => {
        const [x, y] = wobble(p, amp);
        return `${k === 0 ? 'M' : 'L'}${x.toFixed(3)} ${y.toFixed(3)}`;
      })
      .join('');
    d += 'Z';
  }
  cache.set(key, d);
  return d;
};
