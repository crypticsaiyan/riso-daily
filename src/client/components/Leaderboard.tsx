import { useEffect, useState } from 'react';
import type { Board, BoardRow, LeaderboardResponse, PostKind } from '../../shared/api';
import { fetchLeaderboard } from '../lib/api';
import { formatTime } from '../lib/format';
import type { Ink } from '../../shared/game/types';
import { Char, Crew } from './Crew';
import { Panel } from './Panel';

type Tab = 'print' | 'week' | 'streaks';

const TABS: Tab[] = ['print', 'week', 'streaks'];

/** Silver, gold, bronze: shown left to right, winner in the middle. */
const PODIUM: { index: number; ink: Ink }[] = [
  { index: 1, ink: 'teal' },
  { index: 0, ink: 'yellow' },
  { index: 2, ink: 'pink' },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const score = (tab: Tab, row: BoardRow) => {
  if (tab === 'print') return `${plural(row.value, 'move')}${row.ms === null ? '' : ` · ${formatTime(row.ms)}`}`;
  return tab === 'week' ? plural(row.value, 'pt') : plural(row.value, 'day');
};

const NOTE: Record<Tab, string> = {
  print: 'Fewest moves. Ties go to the faster print.',
  week: '10 points for the goal, more for beating it. Resets Monday, UTC.',
  streaks: 'Longest run of dailies in a row.',
};

const EMPTY: Record<Tab, string> = {
  print: 'Nobody has printed this yet. Be first!',
  week: 'No points yet this week. Solve a daily!',
  streaks: 'No streaks yet. Start one today!',
};

const Podium = ({ rows, tab }: { rows: BoardRow[]; tab: Tab }) => (
  <ol className="podium">
    {PODIUM.map(({ index, ink }) => {
      const row = rows[index];
      if (!row) return null;
      return (
        <li key={row.username} className={`place-${row.place}`}>
          <Char ink={ink} mood={index === 0 ? 'joy' : 'wave'} rank={index === 0 ? 'Master Printer' : null} />
          <span className="block">{row.place}</span>
          <span className="name">{row.username}</span>
          <span className="sub">{score(tab, row)}</span>
        </li>
      );
    })}
  </ol>
);

const Row = ({ row, tab, mine }: { row: BoardRow; tab: Tab; mine: boolean }) => (
  <li className={mine ? 'mine' : ''}>
    <span className="place">{row.place}</span>
    <span className="name">{mine ? 'You' : row.username}</span>
    <span>{score(tab, row)}</span>
  </li>
);

const BoardView = ({ board, tab }: { board: Board; tab: Tab }) => {
  const { rows, me, players } = board;
  if (rows.length === 0) {
    return (
      <div className="empty">
        <Crew moods={['wave', 'idle', 'wave']} />
        <p>{EMPTY[tab]}</p>
      </div>
    );
  }
  const listed = rows.slice(3);
  const meBelow = me !== null && me.place > rows.length;
  return (
    <>
      <Podium rows={rows} tab={tab} />
      <p className="note">{NOTE[tab]}</p>
      {listed.length > 0 || meBelow ? (
        <ol className="rows">
          {listed.map((row) => (
            <Row key={row.username} row={row} tab={tab} mine={row.username === me?.username} />
          ))}
          {meBelow ? <Row row={me} tab={tab} mine /> : null}
        </ol>
      ) : null}
      <p className="note">
        {me ? `You are ${me.place} of ${players.toLocaleString()}` : `${plural(players, 'player')}. ${tab === 'print' ? 'Solve this print' : 'Solve a daily'} to join them.`}
      </p>
    </>
  );
};

export const Leaderboard = ({ kind, onClose }: { kind: PostKind; onClose?: () => void }) => {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('print');
  const label: Record<Tab, string> = { print: kind === 'daily' ? 'Daily' : 'This print', week: 'Week', streaks: 'Streaks' };

  useEffect(() => {
    let cancelled = false;
    fetchLeaderboard()
      .then((res) => !cancelled && setData(res))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Panel title="Leaderboard" tabs={TABS} labels={label} tab={tab} onTab={setTab} onClose={onClose}>
      {data ? (
        <BoardView board={data[tab]} tab={tab} />
      ) : (
        <div className="empty">
          <Crew moods={failed ? ['worry', 'worry', 'worry'] : ['joy', 'joy', 'joy']} />
          <p role="status">{failed ? 'Could not load the leaderboard' : 'Counting prints'}</p>
        </div>
      )}
    </Panel>
  );
};
