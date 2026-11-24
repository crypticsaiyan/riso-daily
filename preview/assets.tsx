// Dev only: draws the app icon and share image from the game's own art, for screenshotting.
import '../src/client/index.css';
import { createRoot } from 'react-dom/client';
import { generateDaily } from '../src/shared/game/generate';
import { Crew } from '../src/client/components/Crew';
import { GrainDefs, Print, Wordmark } from '../src/client/components/Ink';
import { encodeCounts } from '../src/shared/game/engine';

const p = generateDaily('2026-10-30');
const v = (teal: number, pink: number, yellow: number) => encodeCounts({ teal, pink, yellow });
const tiny = [v(1, 0, 0), v(1, 0, 0), v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0), v(0, 0, 1), v(0, 1, 1), v(0, 0, 1)];
const icon = new URLSearchParams(location.search).get('kind') === 'icon';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <>
      <GrainDefs />
      <style>{`
        .asset{position:absolute;inset:0;background:var(--fleck),var(--grain),#c4efdb;color:#1b1f4b;overflow:hidden}
        .icon-art .framed{position:absolute;left:192px;top:92px;width:640px;border-radius:72px;box-shadow:0 0 0 22px #1b1f4b;padding:18px}
        .icon-art .crew{position:absolute;left:42px;top:590px;width:940px}.icon-art .crew .char{width:36%}
        .share .words{position:absolute;left:70px;top:130px;width:500px}.share .wordmark{height:210px;margin:0 0 34px -12px}
        .share p{font-size:62px;line-height:1}.share .framed{position:absolute;right:90px;top:52px;width:430px;border-radius:30px;box-shadow:0 0 0 8px #1b1f4b}
        .share .crew{position:absolute;right:52px;top:430px;width:506px}.asset *{animation:none!important}`}</style>
      {icon ? (
        <div className="asset icon-art">
          <div className="framed"><Print size={3} target={tiny} grid={false} /></div>
          <Crew moods={['carry', 'joy', 'carry']} />
        </div>
      ) : (
        <div className="asset share">
          <div className="words"><Wordmark /><p>One print a day.<br />Help the ink crew copy it.</p></div>
          <div className="framed"><Print size={p.size} target={p.target} /></div>
          <Crew moods={['carry', 'joy', 'carry']} />
        </div>
      )}
    </>
  );
}
