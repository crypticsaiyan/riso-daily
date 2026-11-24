import { useState } from 'react';
import { isMuted, setMuted } from '../lib/sound';
import { Icon } from './Icon';

export const SoundButton = () => {
  const [muted, setState] = useState(isMuted());
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
      onClick={() => {
        setMuted(!muted);
        setState(!muted);
      }}
    >
      <Icon name={muted ? 'mute' : 'sound'} />
    </button>
  );
};
