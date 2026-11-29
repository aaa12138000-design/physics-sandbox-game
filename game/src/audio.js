// Tumble Yard — synthesized sound effects with plain WebAudio.
// No audio files: every sound is built from oscillators and filtered noise.
// The context starts only after a user gesture (a click or key press).

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function noiseBuffer(seconds) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

// A low thud for a body hitting something; strength 0..1 sets volume + pitch.
export function thud(strength) {
  if (!ctx || !master) return;
  const s = Math.max(0.05, Math.min(1, strength));
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + 60 * s, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.5 * s, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(og).connect(master);
  osc.start(t);
  osc.stop(t + 0.16);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.08);
  const bp = ctx.createBiquadFilter();
  bp.type = 'lowpass';
  bp.frequency.value = 700 + 900 * s;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.35 * s, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  src.connect(bp).connect(ng).connect(master);
  src.start(t);
}

// A bigger crash when many parts collide at once.
export function crash(strength) {
  if (!ctx || !master) return;
  const s = Math.max(0.1, Math.min(1, strength));
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.3);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 500;
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.6 * s, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
  thud(s * 0.8);
}

// A short UI click.
export function click() {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(660, t + 0.05);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.08);
}

// A pop when a part spawns.
export function pop() {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(640, t + 0.09);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.12);
}

// A little fanfare arpeggio when the yard is cleared.
export function fanfare() {
  if (!ctx || !master) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.11;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}
