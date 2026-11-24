const KEY = 'riso:muted';

let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';

export const isMuted = () => muted;

export const setMuted = (value: boolean) => {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // storage can be blocked in some webviews
  }
};

const audio = () => {
  if (muted || document.hidden) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

/** Soft paper thump: filtered noise with a fast decay. */
const thump = (freq: number, gain: number, length = 0.09) => {
  const a = audio();
  if (!a) return;
  const frames = Math.floor(a.sampleRate * length);
  const buffer = a.createBuffer(1, frames, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 3;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start();
};

const tone = (freq: number, at: number, length: number, gain: number) => {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  const g = a.createGain();
  const t = a.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
};

export const sfx = {
  place: () => thump(900, 0.5),
  lift: () => thump(1800, 0.25, 0.05),
  turn: () => thump(3200, 0.18, 0.035),
  printed: () => {
    thump(500, 0.6, 0.2);
    [523, 659, 784].forEach((f, i) => tone(f, 0.12 + i * 0.09, 0.5, 0.12));
  },
};
