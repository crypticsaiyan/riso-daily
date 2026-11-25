import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import type { PuzzleResponse, RisoPost } from '../shared/api';
import { weekdayName } from '../shared/dates';
import { parseRisoPost } from '../shared/validate';
import { Crew, Loader } from './components/Crew';
import { Icon } from './components/Icon';
import { GrainDefs, Print, Wordmark } from './components/Ink';
import { fetchPuzzle } from './lib/api';
import { dayClass } from './lib/format';

const headingFor = (p: RisoPost) => {
  if (p.kind === 'daily') return `No. ${p.number} · ${weekdayName(p.date)}`;
  return p.kind === 'print' ? 'Community print' : 'Practice print';
};

const TITLES = { game: 'Riso', shop: 'Riso Print Shop', leaderboard: 'Riso Leaderboard', help: 'Riso Help' };

/**
 * Inline feed card. Tap only and fixed height: nothing here scrolls, drags, or captures the
 * wheel, so the feed always scrolls past it. Play happens in the expanded game view.
 */
export const Splash = ({ post }: { post: RisoPost | null }) => {
  const [info, setInfo] = useState<PuzzleResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchPuzzle()
      .then(setInfo)
      .catch(() => setFailed(true));
  }, []);

  const p = post ?? info?.post;
  if (!p) return failed ? <main className="screen center">This print is missing</main> : <Loader text="Waking the ink crew" />;

  const open = (e: ReactMouseEvent, entry: keyof typeof TITLES) =>
    requestExpandedMode(e.nativeEvent, entry, { title: TITLES[entry] });

  const solves = info?.crowd.solves ?? 0;
  const mine = info?.mine ?? null;
  const streak = info?.streak?.current ?? 0;

  return (
    <div className={`theme ${dayClass(p.date)}`}>
      <main className="screen card">
        <header className="line">
          <Wordmark />
          <p>{headingFor(p)}</p>
        </header>
        <div className="show">
          <div className="framed">
            <Print size={p.puzzle.size} target={p.puzzle.target} />
          </div>
          <Crew moods={mine ? ['joy', 'joy', 'joy'] : ['carry', 'wave', 'carry']} />
        </div>
        <p className="pitch">{p.author ? `A print by u/${p.author}. Can you copy it?` : "Help the ink crew copy today's print."}</p>
        <button type="button" className="go" onClick={(e) => open(e, 'game')}>
          {mine ? (
            `Printed in ${mine.moves} moves. See results`
          ) : (
            <>
              Let's print
              <Icon name="play" />
            </>
          )}
        </button>
        <div className="foot">
          <span>
            {solves > 0 ? `${solves.toLocaleString()} printed` : 'Be the first'}
            <span className="wide-only"> · goal {p.puzzle.par}</span>
          </span>
          {streak > 0 ? (
            <span className="streak" aria-label={`${streak} day streak`}>
              <Icon name="flame" />
              {streak}
            </span>
          ) : null}
          <button type="button" className="icon-button push" aria-label="Leaderboard" onClick={(e) => open(e, 'leaderboard')}>
            <Icon name="trophy" />
          </button>
          <button type="button" className="icon-button" aria-label="Help" onClick={(e) => open(e, 'help')}>
            <Icon name="help" />
          </button>
          <button type="button" className="link" onClick={(e) => open(e, 'shop')}>
            Design one
          </button>
        </div>
      </main>
    </div>
  );
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GrainDefs />
      <Splash post={parseRisoPost(context.postData)} />
    </StrictMode>
  );
}
