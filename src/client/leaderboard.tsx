import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { context } from '@devvit/web/client';
import { dateKey } from '../shared/dates';
import { parseRisoPost } from '../shared/validate';
import { GrainDefs } from './components/Ink';
import { Leaderboard } from './components/Leaderboard';
import { dayClass } from './lib/format';

const post = parseRisoPost(context.postData);
const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GrainDefs />
      <main className={`theme ${dayClass(post?.date ?? dateKey(new Date()))}`}>
        <Leaderboard kind={post?.kind ?? 'daily'} />
      </main>
    </StrictMode>
  );
}
