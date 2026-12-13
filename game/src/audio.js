// WebAudio synth: no audio files. Short oscillator envelopes for UI, steel,
// arrows, fire, healing and the turn banner, plus a soft lute-ish loop.

let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.08, 'triangle', 0.12); tone(880, 0.1, 'triangle', 0.1, null, 0.05); },
  move() { noise(0.16, 0.06, 500); tone(220, 0.12, 'sine', 0.05, 180); },
  sword() { noise(0.12, 0.18, 3200); tone(1400, 0.14, 'square', 0.04, 500); },
  arrow() { noise(0.22, 0.1, 1800); tone(900, 0.2, 'sine', 0.05, 300); },
  fire() { noise(0.5, 0.22, 700); tone(160, 0.45, 'sawtooth', 0.08, 60); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.1, null, i * 0.09)); },
  miss() { noise(0.18, 0.08, 2400); },
  hurt() { tone(180, 0.16, 'square', 0.09, 90); },
  fall() { tone(320, 0.5, 'triangle', 0.14, 70); noise(0.3, 0.1, 400, 0.05); },
  banner() { tone(392, 0.22, 'triangle', 0.14); tone(587, 0.3, 'triangle', 0.14, null, 0.14); },
  enemyBanner() { tone(330, 0.22, 'triangle', 0.12); tone(262, 0.32, 'triangle', 0.12, null, 0.14); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.42, 'triangle', 0.15, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.2)); },
  denied() { tone(160, 0.14, 'square', 0.07); },
};

const MELODY = [330, 0, 392, 440, 0, 392, 330, 294, 330, 0, 262, 294, 330, 0, 0, 0,
  330, 0, 392, 440, 523, 0, 440, 392, 440, 392, 330, 294, 262, 0, 294, 0];

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    const f = MELODY[step % MELODY.length];
    if (f) tone(f, 0.34, 'triangle', 0.045);
    if (step % 8 === 0) tone(131, 0.9, 'sine', 0.05);
    step++;
  }, 300);
}

export function setMuted(muted) {
  if (master) master.gain.value = muted ? 0 : 0.5;
}
