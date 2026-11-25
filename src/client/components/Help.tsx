import { useState } from 'react';
import type { ReactNode } from 'react';
import { encodeCounts } from '../../shared/game/engine';
import { INKS } from '../../shared/game/types';
import type { Cell } from '../../shared/game/types';
import type { Rank } from '../../shared/progress';
import { Char, Mixes } from './Crew';
import { Print, StencilIcon } from './Ink';
import { Panel } from './Panel';

type Tab = 'play' | 'rules' | 'faq';

const TABS = ['play', 'rules', 'faq'] as const;
const LABELS: Record<Tab, string> = { play: 'How to', rules: 'Rules', faq: 'FAQ' };

const SQUARE: Cell[] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];
const ink = (teal: number, pink: number) => encodeCounts({ teal, pink, yellow: 0 });
const EXAMPLE = [ink(1, 0), ink(1, 0), 0, ink(1, 0), ink(1, 1), ink(0, 1), 0, ink(0, 1), ink(0, 1)];

const Example = () => (
  <div className="example" role="img" aria-label="A blue stencil and a pink stencil make a print with an indigo square where they overlap">
    <span>
      <StencilIcon cells={SQUARE} ink="teal" />
    </span>
    <b>+</b>
    <span>
      <StencilIcon cells={SQUARE} ink="pink" />
    </span>
    <b>=</b>
    <span>
      <Print size={3} target={EXAMPLE} />
    </span>
  </div>
);

const STEPS: ReactNode[] = [
  'Look at the print. Your paper has to match it, square for square.',
  'Drag stencils onto the paper. Every stencil gets used.',
  'Tap a stencil on the paper to pick it, then tap it again to turn it. Flip mirrors it.',
  'Overlap inks to mix new colours. The same ink twice prints darker.',
  'Hold Compare to see the print on your paper. Match every square and it prints!',
];

const HowTo = () => (
  <>
    <Example />
    <ol className="steps">
      {STEPS.map((step, i) => (
        <li key={i}>
          <strong>{i + 1}</strong>
          <span>{step}</span>
        </li>
      ))}
    </ol>
    <Mixes doubles />
  </>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);

const POINTS: [string, number][] = [
  ['2 under goal', 12],
  ['1 under goal', 11],
  ['On goal', 10],
  ['1 over goal', 9],
  ['2 over goal', 8],
];

const RANKS: [Rank, string][] = [
  ['Apprentice', 'Your first daily'],
  ['Printer', '10 dailies, or 7 in a row'],
  ['Master Printer', '50 dailies, or 30 in a row'],
];

const Rules = () => (
  <>
    <Section title="Moves">
      <p>Placing, sliding, turning, flipping and taking off each cost 1 move. Picking a stencil and Compare are free.</p>
    </Section>
    <Section title="Goal">
      <p>The fewest moves we know for this print: 1 to place each stencil, plus 1 for each turn or flip it needs.</p>
    </Section>
    <Section title="Your score">
      <p>Your first finish of each print counts. Fewest moves wins, and time only breaks ties. The clock starts on your first move.</p>
    </Section>
    <Section title="Weekly points">
      <p>Each daily pays points, if you print it that day or the next.</p>
      <ul className="table">
        {POINTS.map(([label, n]) => (
          <li key={label}>
            <span>{label}</span>
            <span>{n} points</span>
          </li>
        ))}
      </ul>
      <p>15 at most, 1 at least. Resets Monday, UTC.</p>
    </Section>
    <Section title="Streaks and ranks">
      <p>Print dailies in a row to grow a streak.</p>
      <ul className="ranks">
        {RANKS.map(([rank, how], i) => (
          <li key={rank}>
            <Char ink={INKS[i] ?? 'teal'} rank={rank} />
            <span>
              <strong>{rank}</strong>
              {how}
            </span>
          </li>
        ))}
      </ul>
    </Section>
    <Section title="Print Shop">
      <p>Keep prints and titles friendly. Use 2 to 6 stencils, no two the same shape, each overlapping another. One print every 10 minutes.</p>
    </Section>
  </>
);

/** The daily posts at 00:01 UTC. Shown in the player's own time. */
const postTime = () => {
  const today = new Date();
  today.setUTCHours(0, 1, 0, 0);
  return today.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const FAQ: [string, () => string][] = [
  ['What is the goal number?', () => 'The fewest moves we know for that print. You can take as many as you like, but matching the goal pays 10 weekly points.'],
  ['Can I beat the goal?', () => 'Sometimes! Any layout that matches the print counts, so a smarter one can come in under.'],
  ['When is the next print?', () => `Every day around ${postTime()} your time (00:01 UTC). Mondays are gentle, Sundays are a big 7x7.`],
  ['I missed a day. Is my streak gone?', () => "Not if you missed just one. Print yesterday's daily before today's and the streak carries on."],
  ['Can I play old prints?', () => 'Yes, from their posts. Late ones count toward your rank, but not toward weekly points or streaks.'],
  ['Can I leave and come back?', () => 'Yes. Your moves are kept on this device until you finish.'],
  ['Why was my score not saved?', () => 'You need to be logged in to Reddit to save scores and streaks.'],
  ['I cannot tell two colours apart.', () => 'Dailies are checked for common colour blindness. If one is still tricky, hold Compare and watch which squares change.'],
  ['Are there keyboard controls?', () => '1 to 6 pick a stencil, R turns, F flips, Backspace takes it off, Esc lets go. Placing needs a tap or a drag.'],
  ['How does my print become the daily?', () => "Publish it in the Print Shop. On Saturdays the week's best voted print can become the daily, with your name on it."],
  ['Do practice and community prints count?', () => 'They have their own board, but do not add points or streaks.'],
  ['Found a bug?', () => 'Tell us in the comments. Your phone model helps a lot.'],
];

const Faq = () => (
  <div className="faq">
    {FAQ.map(([q, a], i) => (
      <details key={q} open={i === 0}>
        <summary>{q}</summary>
        <p>{a()}</p>
      </details>
    ))}
  </div>
);

export const Help = ({ start = 'play', onClose }: { start?: Tab; onClose?: () => void }) => {
  const [tab, setTab] = useState<Tab>(start);
  return (
    <Panel title="Help" tabs={TABS} labels={LABELS} tab={tab} onTab={setTab} onClose={onClose}>
      <div className="help">{tab === 'play' ? <HowTo /> : tab === 'rules' ? <Rules /> : <Faq />}</div>
    </Panel>
  );
};
