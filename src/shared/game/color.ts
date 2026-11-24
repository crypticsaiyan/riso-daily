import { decodeCell } from './engine.ts';
import { INKS } from './types.ts';
import type { Ink } from './types.ts';

/** Ink drum colours. The `teal` id is stored on old posts, so it stays; players see "Blue". */
export const INK_HEX: Record<Ink, string> = { teal: '#50AAEB', pink: '#FF9BAA', yellow: '#FFE26E' };

/** Share of the paper the speckled texture actually covers with ink. */
const COVERAGE = 0.78;

/** Two colours in one print closer than this are too easy to confuse (CIE76 distance). */
export const MIN_COLOR_GAP = 10;

type Rgb = [number, number, number];

const printed = (ink: Ink): Rgb => {
  const at = (i: number) => 255 - (255 - Number.parseInt(INK_HEX[ink].slice(i, i + 2), 16)) * COVERAGE;
  return [at(1), at(3), at(5)];
};

const toLinear = (v: number) => {
  const c = Math.min(255, Math.max(0, v)) / 255;
  return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92;
};

/** Normal, red-blind, green-blind and blue-blind vision, as matrices over linear RGB (Machado 2009). */
const VISIONS: readonly (readonly number[])[] = [
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
];

const toLab = (rgb: Rgb, m: readonly number[]): Rgb => {
  const lin = rgb.map(toLinear);
  const row = (i: number) => {
    const sum = [0, 1, 2].reduce((acc, j) => acc + (m[i * 3 + j] ?? 0) * (lin[j] ?? 0), 0);
    return Math.min(1, Math.max(0, sum));
  };
  const [r, g, b] = [row(0), row(1), row(2)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
  const y = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
  const z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};

const mixCell = (value: number): Rgb => {
  const counts = decodeCell(value);
  let out: Rgb = [255, 255, 255];
  for (const ink of INKS) {
    const p = printed(ink);
    for (let n = 0; n < counts[ink]; n++) out = [(out[0] * p[0]) / 255, (out[1] * p[1]) / 255, (out[2] * p[2]) / 255];
  }
  return out;
};

/** Smallest distance between any two different squares of a print, in the worst kind of vision. */
export const colorGap = (target: readonly number[]): number => {
  const colors = [...new Set(target)].map(mixCell);
  let gap = Infinity;
  for (const vision of VISIONS) {
    const labs = colors.map((c) => toLab(c, vision));
    labs.forEach((a, i) => {
      for (const b of labs.slice(i + 1)) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    });
  }
  return gap;
};
