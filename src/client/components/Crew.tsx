import { INKS } from '../../shared/game/types';
import type { Ink } from '../../shared/game/types';
import { MIXES, NAVY } from '../lib/palette';
import type { Rank } from '../../shared/progress';

export type Mood = 'idle' | 'carry' | 'wave' | 'joy' | 'worry' | 'sleep';

const BODY: Record<Ink, string> = {
  teal: 'M50 14c24 0 37 17 37 40 0 25-14 38-37 38S13 79 13 54c0-23 13-40 37-40z',
  pink: 'M50 5c5 13 33 27 33 55 0 22-13 33-33 33S17 82 17 60C17 32 45 18 50 5z',
  yellow:
    'M26 20c8-9 16-2 24-6 9-4 17-3 24 5 8 8 3 16 9 25 6 10 4 18-3 26-7 9-4 16-14 21-9 4-16-1-24 1-9 2-19 0-24-8-5-7-2-14-7-22-6-9-4-17 2-24 6-6 5-11 13-18z',
};

const Arms = ({ mood }: { mood: Mood }) => {
  if (mood === 'carry') return <path d="M16 56Q-2 40 8 8M84 56q18-16 8-48" />;
  if (mood === 'joy') return <path d="M16 52Q-4 40-2 20M84 52q20-12 18-32" />;
  if (mood === 'wave') {
    return (
      <>
        <path d="M16 60q-14 4-14 16" />
        <path d="M84 54q18-8 18-28" className="waver" />
      </>
    );
  }
  return <path d="M15 60q-13 4-13 16M85 60q13 4 13 16" />;
};

const Mouth = ({ mood }: { mood: Mood }) => {
  if (mood === 'joy') return <path d="M36 62q14 22 28 0z" fill={NAVY} />;
  if (mood === 'worry') return <path d="M40 70q10-9 20 0" />;
  if (mood === 'sleep') return <circle cx="50" cy="68" r="4" />;
  return <path d={mood === 'wave' ? 'M38 62q12 14 24 0' : 'M42 64q8 7 16 0'} />;
};

const Hat = ({ rank }: { rank: Rank }) => (
  <g stroke={NAVY} strokeWidth="4" strokeLinejoin="round">
    {rank === 'Apprentice' ? <path d="M20 22q30-26 60 0l8 8H12z" fill="#FCF7EA" /> : null}
    {rank === 'Printer' ? <path d="M24 24V2q26-12 52 0v22q-26-9-52 0zM24 14q26-9 52 0" fill="#FF9BAA" /> : null}
    {rank === 'Master Printer' ? <path d="M18 26 14-8l20 16L50-16 66 8l20-16-4 34q-32-9-64 0z" fill="#FFE26E" /> : null}
  </g>
);

type CharProps = { ink: Ink; mood?: Mood; delay?: number; rank?: Rank | null };

/** One member of the ink crew. */
export const Char = ({ ink, mood = 'idle', delay = 0, rank = null }: CharProps) => {
  const look = mood === 'carry' ? -4 : mood === 'worry' ? 3 : 0;
  return (
    <svg viewBox="-12 -8 124 116" className={`char m-${mood}`} style={{ animationDelay: `${delay}ms` }} aria-hidden>
      <g className="limbs" fill="none" strokeWidth="5" strokeLinecap="round">
        <path d="M36 88v13h-7M64 88v13h7" />
        <Arms mood={mood} />
      </g>
      <path d={BODY[ink]} fill="#FFF9EC" />
      <path d={BODY[ink]} fill={`url(#c-${ink})`} transform="translate(1.6 -1)" />
      <path d={BODY[ink]} fill="none" stroke="url(#c-navy)" strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M30 36q4-10 13-13" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" />
      {mood === 'sleep' ? (
        <path d="M31 50q6 5 12 0M57 50q6 5 12 0" fill="none" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
      ) : (
        <g className="eyes">
          {[37, 63].map((x) => (
            <g key={x}>
              <circle cx={x} cy="47" r="10" fill="#fff" stroke={NAVY} strokeWidth="3" />
              <circle cx={x} cy={47 + look} r="5" fill={NAVY} />
            </g>
          ))}
        </g>
      )}
      <g fill="none" stroke={NAVY} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <Mouth mood={mood} />
      </g>
      <g fill="#fff" opacity=".55">
        <circle cx="27" cy="62" r="4" />
        <circle cx="73" cy="62" r="4" />
      </g>
      {rank ? <Hat rank={rank} /> : null}
    </svg>
  );
};

export const Crew = ({ moods }: { moods: [Mood, Mood, Mood] }) => (
  <div className="crew" aria-hidden>
    {INKS.map((ink, i) => (
      <Char key={ink} ink={ink} mood={moods[i] ?? 'idle'} delay={i * 220} />
    ))}
  </div>
);

/** How inks mix, acted out. Doubles only show on prints that use them. */
export const Mixes = ({ doubles }: { doubles: boolean }) => (
  <ul className="mixes" aria-label="How inks mix">
    {[...MIXES, ...(doubles ? [{ inks: ['teal', 'teal'] as const, name: 'Darker' }] : [])].map(({ inks: [a, b], name }) => (
      <li key={name}>
        <span className="mix">
          <Char ink={a} />
          <Char ink={b} />
        </span>
        <span className="mix-name">{name}</span>
      </li>
    ))}
  </ul>
);

export const Loader = ({ text }: { text: string }) => (
  <main className="screen center">
    <Crew moods={['joy', 'joy', 'joy']} />
    <p role="status">{text}</p>
  </main>
);
