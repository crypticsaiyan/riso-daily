import type { Ink } from '../../shared/game/types';

export { INK_HEX } from '../../shared/game/color';

export const NAVY = '#1B1F4B';

export const INK_NAME: Record<Ink, string> = { teal: 'Blue', pink: 'Pink', yellow: 'Yellow' };

/** Tiny misregistration per drum, in cells, so prints look pressed, not rendered. */
export const INK_OFFSET: Record<Ink, [number, number]> = {
  teal: [0.02, -0.014],
  pink: [-0.018, 0.016],
  yellow: [0.01, 0.02],
};

export const MIXES: { inks: [Ink, Ink]; name: string }[] = [
  { inks: ['teal', 'pink'], name: 'Indigo' },
  { inks: ['teal', 'yellow'], name: 'Green' },
  { inks: ['pink', 'yellow'], name: 'Orange' },
];
