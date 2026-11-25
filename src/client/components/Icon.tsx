import type { ReactNode } from 'react';
import { NAVY } from '../lib/palette';

const PATHS = {
  turn: <path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5" />,
  flip: <path d="M12 3v18M9 7 3 17h6zM15 7l6 10h-6z" />,
  off: <path d="M12 3v10M8 9l4 4 4-4M4 16v4h16v-4" />,
  compare: (
    <>
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  sound: <path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12" />,
  mute: <path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6" />,
  share: <path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12.5h5" />,
  shop: <path d="M14 4l6 6-9 9-7 1 1-7zM12 6l6 6" />,
  flame: <path d="M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5 .3 2 1.2 3 2 3 .5-3-.5-5 1.5-9z" />,
  join: <path d="M12 4v16M4 12h16" />,
  play: <path d="M8 5l11 7-11 7z" />,
  ink: <path d="M12 3c2 4 6 7 6 11a6 6 0 0 1-12 0c0-4 4-7 6-11z" />,
  shape: <path d="M4 4h8v8h8v8h-8v-8H4z" />,
  trophy: <path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3v1a4 4 0 0 0 4 4M17 6h4v1a4 4 0 0 1-4 4M12 15v4M8 20h8" />,
  help: <path d="M8 8.5a4 4 0 1 1 5.6 3.7c-1.2.5-1.6 1.2-1.6 2.6M12 19.2v.1" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  trash: <path d="M5 12h14" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" className="icon" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {PATHS[name]}
  </svg>
);

/** First-move guide: drags a stencil toward the paper until the player does. */
export const GuideHand = () => (
  <svg viewBox="0 0 48 56" className="guide" aria-hidden>
    <path
      d="M18 6c0-5 8-5 8 0v17c1-3 7-3 7 1 1-3 7-2 7 2 1-2 5-1 5 3v10c0 10-6 15-14 15-7 0-11-3-14-8L6 35c-3-5 3-9 7-5l5 5z"
      fill="#fff"
      stroke={NAVY}
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);
